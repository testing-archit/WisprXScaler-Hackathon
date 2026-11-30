import { DatabaseSync } from 'node:sqlite';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { stages } from './public/referrals.mjs';
import { validRegistration, gestation } from './public/registration.mjs';
import { choices } from './public/i18n/catalog.mjs';
import { workers, households, fields, seedVisits, validate, reasons } from './public/register.mjs';
import { uuid, fail, json, body, checkAudio } from './http.mjs';
import { careRegister } from './care.mjs';
import { seedHistory } from './public/seed-history.mjs';
import { seedStock, validStockEvent } from './public/stock.mjs';
import { seedFp, validFpEvent } from './public/fp.mjs';
import { seedCbac, seedScreening, validCbacEvent, cleanCbac, adults } from './public/cbac.mjs';
import { seedChildren, newbornChildren, validGrowthEvent } from './public/growth.mjs';
const dataDir = process.env.DATA_DIR || fileURLToPath(new URL('./data/', import.meta.url));
await mkdir(dataDir, { recursive: true });
const db = new DatabaseSync(path.join(dataDir, 'register.sqlite'));
db.exec(
  'PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS visits (space TEXT, id TEXT, payload TEXT, reviewed INTEGER DEFAULT 0, PRIMARY KEY(space,id)); CREATE TABLE IF NOT EXISTS spaces(id TEXT PRIMARY KEY)',
);
db.exec(
  'CREATE TABLE IF NOT EXISTS households(space TEXT,id TEXT,payload TEXT,PRIMARY KEY(space,id))',
);
const householdRows = (space) =>
  db
    .prepare('SELECT payload FROM households WHERE space=?')
    .all(space)
    .map((r) => JSON.parse(r.payload));
db.exec(
  'CREATE TABLE IF NOT EXISTS referrals(space TEXT,visitId TEXT,stage INTEGER,PRIMARY KEY(space,visitId))',
);
db.exec(
  'CREATE TABLE IF NOT EXISTS audio(space TEXT,visitId TEXT,pcm BLOB,PRIMARY KEY(space,visitId))',
);
const hasAudio = db.prepare('SELECT 1 FROM audio WHERE space=? AND visitId=?');
const statusFor = db.prepare('SELECT stage FROM referrals WHERE space=? AND visitId=?');
const care = careRegister(db);
const markReviewed = db.prepare('UPDATE visits SET reviewed=1 WHERE space=? AND id=?');
db.exec('CREATE TABLE IF NOT EXISTS stock(space TEXT,id TEXT,payload TEXT,PRIMARY KEY(space,id))');
const insertStock = db.prepare('INSERT OR IGNORE INTO stock VALUES(?,?,?)');
db.exec('CREATE TABLE IF NOT EXISTS fp(space TEXT,id TEXT,payload TEXT,PRIMARY KEY(space,id))');
const insertFp = db.prepare('INSERT OR IGNORE INTO fp VALUES(?,?,?)');
db.exec('CREATE TABLE IF NOT EXISTS cbac(space TEXT,id TEXT,payload TEXT,PRIMARY KEY(space,id))');
const insertCbac = db.prepare('INSERT OR IGNORE INTO cbac VALUES(?,?,?)');
db.exec('CREATE TABLE IF NOT EXISTS growth(space TEXT,id TEXT,payload TEXT,PRIMARY KEY(space,id))');
const insertGrowth = db.prepare('INSERT OR IGNORE INTO growth VALUES(?,?,?)');
const growthRows = (space) =>
  db.prepare('SELECT payload FROM growth WHERE space=?').all(space).map((r) => JSON.parse(r.payload));
// Earlier antenatal visits for the practice register. Registers opened before
// the history existed receive it once, on their first request after an upgrade.
const historied = new Set();
function addHistory(space) {
  if (historied.has(space)) return;
  historied.add(space);
  if (!db.prepare("SELECT 1 FROM growth WHERE space=? AND id LIKE 'seed-%'").get(space)) {
    // Children are stored once, so their ages stay fixed against their weighings.
    const { children, weights } = seedChildren(households);
    for (const c of children) insertGrowth.run(space, 'seed-child-' + c.id, JSON.stringify({ ...c, kind: 'child' }));
    for (const e of weights) insertGrowth.run(space, e.id, JSON.stringify(e));
  }
  if (!db.prepare("SELECT 1 FROM fp WHERE space=? AND id LIKE 'seed-%'").get(space))
    for (const e of seedFp(households)) insertFp.run(space, e.id, JSON.stringify(e));
  if (!db.prepare("SELECT 1 FROM cbac WHERE space=? AND id LIKE 'seed-%'").get(space))
    for (const e of [...seedCbac(households), ...seedScreening(households)]) insertCbac.run(space, e.id, JSON.stringify(e));
  if (!db.prepare("SELECT 1 FROM stock WHERE space=? AND id LIKE 'seed-%'").get(space))
    for (const e of seedStock(workers, households)) insertStock.run(space, e.id, JSON.stringify(e));
  if (db.prepare("SELECT 1 FROM visits WHERE space=? AND id LIKE 'hist-%'").get(space)) return;
  for (const visit of seedHistory()) {
    care.save(space, visit);
    if (visit.reviewed) markReviewed.run(space, visit.id);
  }
}
function openRegister(space) {
  if (db.prepare('SELECT 1 FROM spaces WHERE id=?').get(space)) return addHistory(space);
  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare('INSERT INTO spaces(id) VALUES(?)').run(space);
    for (const visit of seedVisits()) care.save(space, visit);
    db.exec('COMMIT');
    addHistory(space);
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export async function registerApi(req, res, url, space) {
  openRegister(space);
  if (url.pathname === '/api/households' && req.method === 'GET')
    return json(res, 200, householdRows(space));
  if (url.pathname === '/api/households' && req.method === 'POST') {
    let row;
    try {
      row = JSON.parse(await body(req, 8192));
    } catch {
      throw fail(400, 'Invalid registration.');
    }
    if (
      !row ||
      !uuid.test(row.id) ||
      !workers.includes(row.worker) ||
      !Number.isFinite(Date.parse(row.at)) ||
      row.confirmed !== true ||
      !validRegistration(row)
    )
      throw fail(422, 'Check registration.');
    const safe = {
      id: row.id,
      name: row.name,
      hi: row.name,
      at: row.at,
      worker: row.worker,
      village: row.village,
      confirmed: true,
    };
    for (const key of [
      'age',
      'previous',
      'partner',
      'phone',
      'lmp',
      'caesarean',
      'stillbirth',
      'miscarriage',
    ])
      if (row[key] != null) safe[key] = row[key];
    if (row.lmp) Object.assign(safe, gestation(row.lmp, new Date(row.at)));
    const payload = JSON.stringify(safe);
    const added = db
      .prepare('INSERT OR IGNORE INTO households VALUES(?,?,?)')
      .run(space, row.id, payload);
    if (
      !added.changes &&
      db.prepare('SELECT payload FROM households WHERE space=? AND id=?').get(space, row.id)
        ?.payload !== payload
    )
      throw fail(409, 'Registration already exists.');
    return json(res, 200, { saved: true });
  }
  if (url.pathname === '/api/audio') {
    const id = url.searchParams.get('id');
    if (!db.prepare('SELECT 1 FROM visits WHERE space=? AND id=?').get(space, id))
      throw fail(404, 'Confirmed visit required.');
    if (req.method === 'POST') {
      const pcm = await body(req, 185 * 32000 + 44);
      checkAudio(pcm);
      const inserted = db.prepare('INSERT OR IGNORE INTO audio VALUES(?,?,?)').run(space, id, pcm);
      if (
        !inserted.changes &&
        !db.prepare('SELECT 1 FROM audio WHERE space=? AND visitId=? AND pcm=?').get(space, id, pcm)
      )
        throw fail(409, 'Different audio already stored.');
      return json(res, 200, { saved: true });
    }
    if (req.method === 'GET') {
      const row = db.prepare('SELECT pcm FROM audio WHERE space=? AND visitId=?').get(space, id);
      if (!row) throw fail(404, 'Recording unavailable.');
      res.writeHead(200, { 'Content-Type': 'audio/wav', 'Cache-Control': 'no-store' });
      res.end(row.pcm);
      return;
    }
  }
  if (url.pathname === '/api/referrals' && req.method === 'POST') {
    let data;
    try {
      data = JSON.parse(await body(req, 4096));
    } catch {
      throw fail(400, 'Invalid referral');
    }
    const index = stages.indexOf(data?.status),
      visit = db
        .prepare('SELECT payload FROM visits WHERE space=? AND id=?')
        .get(space, String(data?.visitId));
    if (
      data?.confirmed !== true ||
      index < 0 ||
      !visit ||
      !reasons(JSON.parse(visit.payload)).length
    )
      throw fail(422, 'Confirm a flagged visit.');
    db.prepare(
      'INSERT INTO referrals VALUES(?,?,?) ON CONFLICT(space,visitId) DO UPDATE SET stage=max(stage,excluded.stage)',
    ).run(space, data.visitId, index);
    return json(res, 200, { saved: true });
  }
  if (url.pathname === '/api/visits' && req.method === 'GET') {
    return json(
      res,
      200,
      care.list(space).map((v) => {
        return {
          ...v,
          hasAudio: !!hasAudio.get(space, v.id),
          referral: stages[statusFor.get(space, v.id)?.stage],
        };
      }),
    );
  }
  if (url.pathname === '/api/visits' && req.method === 'POST') {
    let data;
    try {
      data = JSON.parse(await body(req, 24000));
    } catch (err) {
      throw err.status ? err : fail(400, 'Invalid visit.');
    }
    if (
      !data ||
      !uuid.test(data.id) ||
      data.confirmed !== true ||
      typeof data.at !== 'string' ||
      isNaN(Date.parse(data.at))
    )
      throw fail(422, 'A confirmed and dated visit is required.');
    const visit = Object.fromEntries(fields.map((k) => [k, data[k] ?? null]));
    if (data.type != null) {
      visit.type = data.type;
      visit.extra = data.extra;
    }
    if (workers.includes(data.worker)) visit.worker = data.worker;
    const issue = validate(visit, [...households, ...householdRows(space)]);
    if (issue) throw fail(422, 'Check the visit field: ' + issue);
    visit.id = data.id;
    visit.at = new Date(data.at).toISOString();
    if (data.transcript != null) {
      if (
        typeof data.transcript !== 'string' ||
        data.transcript.length > 3500 ||
        !choices.has(data.language)
      )
        throw fail(422, 'Invalid transcript.');
      visit.transcript = data.transcript;
      visit.language = data.language;
    }
    if (['Browser', 'Sarvam', 'Offline Whisper', 'Practice transcript'].includes(data.engine))
      visit.engine = data.engine;
    const payload = JSON.stringify(visit);
    if (
      !care.save(space, visit).changes &&
      db.prepare('SELECT payload FROM visits WHERE space=? AND id=?').get(space, visit.id)
        ?.payload !== payload
    )
      throw fail(409, 'Visit ID already belongs to a different record.');
    return json(res, 200, { saved: true });
  }
  if (url.pathname === '/api/growth' && req.method === 'GET') return json(res, 200, growthRows(space));
  if (url.pathname === '/api/growth' && req.method === 'POST') {
    let e;
    try {
      e = JSON.parse(await body(req, 2048));
    } catch {
      throw fail(400, 'Invalid weighing.');
    }
    const children = [...growthRows(space).filter((r) => r.kind === 'child'), ...newbornChildren(households)];
    if (!validGrowthEvent(e, workers, households, children)) throw fail(422, 'Check the weighing.');
    const safe = { id: e.id, kind: 'weight', childId: e.childId, worker: e.worker, weight: Math.round(e.weight * 100) / 100, at: new Date(e.at).toISOString(), confirmed: true };
    const payload = JSON.stringify(safe);
    if (
      !insertGrowth.run(space, safe.id, payload).changes &&
      db.prepare('SELECT payload FROM growth WHERE space=? AND id=?').get(space, safe.id)?.payload !== payload
    )
      throw fail(409, 'Weighing ID already used.');
    return json(res, 200, { saved: true });
  }
  if (url.pathname === '/api/fp' && req.method === 'GET')
    return json(
      res,
      200,
      db.prepare('SELECT payload FROM fp WHERE space=?').all(space).map((r) => JSON.parse(r.payload)),
    );
  if (url.pathname === '/api/fp' && req.method === 'POST') {
    let e;
    try {
      e = JSON.parse(await body(req, 2048));
    } catch {
      throw fail(400, 'Invalid family planning entry.');
    }
    if (!validFpEvent(e, workers, [...households, ...householdRows(space)]))
      throw fail(422, 'Check the family planning entry.');
    const safe = { id: e.id, person: e.person, worker: e.worker, method: e.method, kind: e.kind, at: new Date(e.at).toISOString(), confirmed: true };
    const payload = JSON.stringify(safe);
    if (
      !insertFp.run(space, safe.id, payload).changes &&
      db.prepare('SELECT payload FROM fp WHERE space=? AND id=?').get(space, safe.id)?.payload !== payload
    )
      throw fail(409, 'Family planning entry ID already used.');
    return json(res, 200, { saved: true });
  }
  if (url.pathname === '/api/cbac' && req.method === 'GET')
    return json(
      res,
      200,
      db.prepare('SELECT payload FROM cbac WHERE space=?').all(space).map((r) => JSON.parse(r.payload)),
    );
  if (url.pathname === '/api/cbac' && req.method === 'POST') {
    let e;
    try {
      e = JSON.parse(await body(req, 2048));
    } catch {
      throw fail(400, 'Invalid CBAC entry.');
    }
    const homes = [...households, ...householdRows(space)];
    const stored = db.prepare('SELECT payload FROM cbac WHERE space=?').all(space).map((r) => JSON.parse(r.payload));
    if (!validCbacEvent(e, workers, adults(stored, homes))) throw fail(422, 'Check the CBAC entry.');
    const payload = JSON.stringify(cleanCbac(e));
    if (
      !insertCbac.run(space, e.id, payload).changes &&
      db.prepare('SELECT payload FROM cbac WHERE space=? AND id=?').get(space, e.id)?.payload !== payload
    )
      throw fail(409, 'CBAC entry ID already used.');
    return json(res, 200, { saved: true });
  }
  if (url.pathname === '/api/stock' && req.method === 'GET')
    return json(
      res,
      200,
      db.prepare('SELECT payload FROM stock WHERE space=?').all(space).map((r) => JSON.parse(r.payload)),
    );
  if (url.pathname === '/api/stock' && req.method === 'POST') {
    let e;
    try {
      e = JSON.parse(await body(req, 2048));
    } catch {
      throw fail(400, 'Invalid stock entry.');
    }
    if (!validStockEvent(e, workers, [...households, ...householdRows(space)]))
      throw fail(422, 'Check the stock entry.');
    const safe = { id: e.id, worker: e.worker, item: e.item, kind: e.kind, qty: e.qty, at: new Date(e.at).toISOString(), confirmed: true };
    if (e.person) safe.person = e.person;
    const payload = JSON.stringify(safe);
    if (
      !insertStock.run(space, safe.id, payload).changes &&
      db.prepare('SELECT payload FROM stock WHERE space=? AND id=?').get(space, safe.id)?.payload !== payload
    )
      throw fail(409, 'Stock entry ID already used.');
    return json(res, 200, { saved: true });
  }
  if (url.pathname === '/api/follow-up' && req.method === 'POST') {
    let task;
    try {
      task = JSON.parse(await body(req, 3000));
    } catch {
      throw fail(400, 'Invalid task.');
    }
    care.assign(space, url.searchParams.get('id'), task);
    return json(res, 200, { assigned: true });
  }
  if (url.pathname === '/api/follow-up/complete' && req.method === 'POST') {
    let at;
    const raw = await body(req, 500);
    if (raw.length) {
      try {
        at = JSON.parse(raw).at;
      } catch {
        throw fail(400, 'Invalid completion.');
      }
    }
    care.complete(space, url.searchParams.get('id'), at);
    return json(res, 200, { completed: true });
  }
  if (url.pathname === '/api/review' && req.method === 'POST') {
    const id = url.searchParams.get('id');
    const row = db.prepare('SELECT payload FROM visits WHERE space=? AND id=?').get(space, id);
    if (!row || !reasons(JSON.parse(row.payload)).length)
      throw fail(404, 'Review item unavailable.');
    db.prepare('UPDATE visits SET reviewed=1 WHERE space=? AND id=?').run(space, id);
    return json(res, 200, { reviewed: true });
  }
  throw fail(404, 'Unknown action.');
}
