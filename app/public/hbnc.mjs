// Home-based newborn care (HBNC): the ASHA's six home visits after a facility
// birth, on days 3, 7, 14, 21, 28 and 42, with newborn weight checks.
// Windows and thresholds are demo settings from the HBNC operational
// guidelines, to be checked by a clinician.
const DAY = 86400000;
const startOf = (value) => {
  const d = new Date(value);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
};
const iso = (t) => new Date(t).toISOString().slice(0, 10);

// Each visit counts for the window that ends on its day.
export const hbncVisits = [
  { day: 3, from: 1, to: 3 },
  { day: 7, from: 4, to: 7 },
  { day: 14, from: 8, to: 14 },
  { day: 21, from: 15, to: 21 },
  { day: 28, from: 22, to: 28 },
  { day: 42, from: 29, to: 42 },
];

export function babyAgeDays(birthDate, at = new Date()) {
  const birth = Date.parse(birthDate + 'T00:00:00Z');
  if (!Number.isFinite(birth)) return null;
  const days = Math.floor((startOf(at) - birth) / DAY);
  return days < 0 ? null : days;
}

export function hbncSchedule(birthDate, visits, now = new Date()) {
  const age = babyAgeDays(birthDate, now);
  if (age == null) return [];
  const birth = Date.parse(birthDate + 'T00:00:00Z');
  const pnc = visits
    .filter((v) => v.type === 'pnc')
    .map((v) => ({ v, day: babyAgeDays(birthDate, v.at) }))
    .filter((x) => x.day != null)
    .sort((a, b) => a.v.at.localeCompare(b.v.at));
  const used = new Set();
  return hbncVisits.map((w) => {
    const hit = pnc.find((x) => !used.has(x.v.id) && x.day >= w.from && x.day <= w.to);
    if (hit) used.add(hit.v.id);
    return {
      day: w.day,
      fromDay: w.from,
      toDay: w.to,
      date: iso(birth + w.day * DAY),
      status: hit ? 'done' : age > w.to ? 'missed' : age >= w.from ? 'due' : 'upcoming',
      visitId: hit?.v.id || null,
      atDay: hit?.day ?? null,
    };
  });
}

// Newborn weight against birth weight: more than 10% lost in the first week,
// or birth weight not regained by two weeks, needs the ANM to look.
export function newbornFindings(visits, household = {}, now = new Date()) {
  const birthDate = household.birthDate;
  if (!birthDate) return [];
  const found = [];
  const weights = visits
    .filter((v) => v.type === 'pnc' && Number.isFinite(v.extra?.babyWeight))
    .map((v) => ({ v, day: babyAgeDays(birthDate, v.at), w: v.extra.babyWeight }))
    .filter((x) => x.day != null)
    .sort((a, b) => a.day - b.day);
  const bw = household.birthWeight;
  if (Number.isFinite(bw) && weights.length) {
    const firstWeek = weights.filter((x) => x.day <= 7);
    const low = firstWeek.find((x) => x.w < bw * 0.9);
    if (low)
      found.push({ id: 'newbornLoss', severity: 'review', evidence: [low.v.id], values: { from: bw, to: low.w, day: low.day } });
    const latest = weights.at(-1);
    if (latest.day >= 14 && latest.w < bw)
      found.push({ id: 'newbornNotRegained', severity: 'review', evidence: [latest.v.id], values: { from: bw, to: latest.w, day: latest.day } });
  }
  for (const c of hbncSchedule(birthDate, visits, now)) {
    if (c.status === 'missed') found.push({ id: 'hbncMissed', severity: 'review', evidence: [], values: { n: c.day } });
    if (c.status === 'due') found.push({ id: 'hbncDue', severity: 'watch', evidence: [], values: { n: c.day, to: c.toDay } });
  }
  return found;
}
