// Pregnancy dating and the antenatal contact schedule.
// Windows follow the four ANC contacts in the MoHFW guidelines and the MCP card:
// 1st by 12 weeks, 2nd at 14–26, 3rd at 28–34, 4th from 36 weeks to delivery.
// They are demo settings, to be checked against current state guidance.

const DAY = 86400000;
const iso = (d) => new Date(d).toISOString().slice(0, 10);
const startOf = (value) => {
  const d = new Date(value);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
};

export const ancContacts = [
  { n: 1, from: 0, to: 12 },
  { n: 2, from: 14, to: 26 },
  { n: 3, from: 28, to: 34 },
  { n: 4, from: 36, to: 42 },
];

export function lmpDate(lmp) {
  const t = Date.parse(lmp + 'T00:00:00Z');
  return Number.isFinite(t) ? t : null;
}

// Completed weeks and days of gestation on a date.
export function gestationAt(lmp, at = new Date()) {
  const start = lmpDate(lmp);
  if (start == null) return null;
  const days = Math.floor((startOf(at) - start) / DAY);
  if (days < 0) return null;
  return { weeks: Math.floor(days / 7), days: days % 7, total: days };
}

export function eddFrom(lmp) {
  const start = lmpDate(lmp);
  return start == null ? null : iso(start + 280 * DAY);
}

export function trimester(weeks) {
  if (weeks == null) return null;
  return weeks < 14 ? 1 : weeks < 28 ? 2 : 3;
}

// Which antenatal contacts are done, missed, due now or still ahead.
// A visit counts for the first open window it falls in.
export function ancSchedule(lmp, visits, now = new Date()) {
  const current = gestationAt(lmp, now);
  if (!current) return [];
  const anc = visits
    .filter((v) => (v.type || 'anc') === 'anc')
    .map((v) => ({ v, week: gestationAt(lmp, v.at)?.weeks }))
    .filter((x) => x.week != null)
    .sort((a, b) => a.v.at.localeCompare(b.v.at));
  const used = new Set();
  return ancContacts.map((c) => {
    const hit = anc.find((x) => !used.has(x.v.id) && x.week >= c.from && x.week <= c.to);
    if (hit) used.add(hit.v.id);
    const start = lmpDate(lmp);
    const window = { from: iso(start + c.from * 7 * DAY), to: iso(start + (c.to * 7 + 6) * DAY) };
    let status;
    if (hit) status = 'done';
    else if (current.weeks > c.to) status = 'missed';
    else if (current.weeks >= c.from) status = 'due';
    else status = 'upcoming';
    return {
      n: c.n,
      fromWeek: c.from,
      toWeek: c.to,
      from: window.from,
      to: window.to,
      status,
      visitId: hit?.v.id || null,
      week: hit?.week ?? null,
    };
  });
}

export function daysBetween(a, b) {
  return Math.round((startOf(b) - startOf(a)) / DAY);
}
