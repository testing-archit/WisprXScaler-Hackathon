import { evaluateVisit } from './public/screening.mjs';

function problem(status, message) {
  return Object.assign(new Error(message), { status });
}

export function careRegister(db) {
  const columns = db.prepare('PRAGMA table_info(visits)').all();
  if (!columns.some((c) => c.name === 'evaluation')) {
    db.exec('ALTER TABLE visits ADD COLUMN evaluation TEXT');
  }
  db.exec(`CREATE TABLE IF NOT EXISTS followups (
    space TEXT NOT NULL,
    visit_id TEXT NOT NULL,
    action TEXT NOT NULL,
    due TEXT NOT NULL,
    assigned_at TEXT NOT NULL,
    completed_at TEXT,
    PRIMARY KEY (space, visit_id)
  )`);
  const writeEvaluation = db.prepare(
    'UPDATE visits SET evaluation=? WHERE space=? AND id=?',
  );
  const legacy = db.prepare(
    'SELECT space,id,payload FROM visits WHERE evaluation IS NULL',
  );
  for (const row of legacy.all()) {
    writeEvaluation.run(
      JSON.stringify(evaluateVisit(JSON.parse(row.payload))),
      row.space,
      row.id,
    );
  }
  const insert = db.prepare(
    'INSERT OR IGNORE INTO visits(space,id,payload,evaluation) VALUES(?,?,?,?)',
  );
  const select = db.prepare(`SELECT v.payload, v.reviewed, v.evaluation,
      f.action, f.due, f.assigned_at, f.completed_at
    FROM visits v LEFT JOIN followups f ON v.space=f.space AND v.id=f.visit_id
    WHERE v.space=?`);
  const getVisit = db.prepare(
    'SELECT reviewed FROM visits WHERE space=? AND id=?',
  );
  const getTask = db.prepare(
    'SELECT action,due FROM followups WHERE space=? AND visit_id=?',
  );
  return {
    save(space, visit) {
      return insert.run(
        space,
        visit.id,
        JSON.stringify(visit),
        JSON.stringify(evaluateVisit(visit)),
      );
    },
    list(space) {
      return select.all(space).map((r) => ({
        ...JSON.parse(r.payload),
        evaluation: JSON.parse(r.evaluation),
        reviewed: !!r.reviewed,
        followUp: r.action
          ? {
              action: r.action,
              due: r.due,
              assignedAt: r.assigned_at,
              completedAt: r.completed_at,
            }
          : null,
      }));
    },
    assign(space, id, task) {
      const visit = getVisit.get(space, id);
      if (!visit) throw problem(404, 'Visit unavailable.');
      if (!visit.reviewed)
        throw problem(
          409,
          'Acknowledge this visit before assigning follow-up.',
        );
      const action = task?.action?.trim?.();
      const due = task?.due;
      if (!action || action.length > 280)
        throw problem(422, 'Enter a short follow-up action.');
      if (
        typeof due !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}$/.test(due) ||
        !Number.isFinite(Date.parse(due)) ||
        new Date(due).toISOString().slice(0, 10) !== due
      )
        throw problem(422, 'Choose a valid follow-up date.');
      db.prepare(
        `INSERT OR IGNORE INTO followups(space,visit_id,action,due,assigned_at)
        VALUES(?,?,?,?,?)`,
      ).run(space, id, action, due, new Date().toISOString());
      const existing = getTask.get(space, id);
      if (existing.action !== action || existing.due !== due)
        throw problem(409, 'A different task already exists for this visit.');
    },
    // A task closed offline carries the time the ASHA closed it. That time is
    // kept when it falls between assignment and now; otherwise the server time is used.
    complete(space, id, at) {
      const task = db
        .prepare('SELECT assigned_at FROM followups WHERE space=? AND visit_id=?')
        .get(space, id);
      if (!task) throw problem(404, 'Task unavailable.');
      const now = new Date();
      const claimed = typeof at === 'string' ? new Date(at) : null;
      const when =
        claimed &&
        Number.isFinite(claimed.getTime()) &&
        claimed <= new Date(now.getTime() + 5 * 60000) &&
        claimed >= new Date(task.assigned_at)
          ? claimed
          : now;
      db.prepare(
        `UPDATE followups SET completed_at=COALESCE(completed_at,?)
        WHERE space=? AND visit_id=?`,
      ).run(when.toISOString(), space, id);
    },
  };
}
