import { ancSchedule, gestationAt } from './pregnancy.mjs';
import { newbornFindings } from './hbnc.mjs';

// Risk across visits, not just in the latest one. Each finding names the visits
// it rests on and the numbers behind it, so a reader can check the reasoning.
// Thresholds are demo settings drawn from MoHFW ANC guidance and the MCP card,
// to be verified by a clinician before any real use.
export const trendSource =
  'MoHFW Guidelines for Antenatal Care and Skilled Attendance at Birth; MCP card. Demo thresholds, to be verified by a clinician.';

export const trendRules = {
  bpRise: { systolic: 15, diastolic: 10 },
  hbDrop: 1,
  anaemia: 11,
  lowGainPerWeek: 0.25,
  highGainPerWeek: 1,
  gainFromWeek: 13,
  nearTerm: 36,
  pastDue: 40,
  overdue: 41,
};

const rank = { urgent: 0, review: 1, watch: 2 };
const round1 = (n) => Math.round(n * 10) / 10;

export function trendFindings(visits, household = {}, now = new Date()) {
  const ordered = [...visits].sort((a, b) => a.at.localeCompare(b.at));
  const anc = ordered.filter((v) => (v.type || 'anc') === 'anc');
  const found = [];
  const add = (id, severity, evidence, values = {}) =>
    found.push({ id, severity, evidence: evidence.map((v) => v.id), values });

  const bp = anc.filter((v) => v.systolic != null && v.diastolic != null);
  if (bp.length >= 2) {
    const [a, b] = bp.slice(-2);
    const ds = b.systolic - a.systolic,
      dd = b.diastolic - a.diastolic;
    const raised = (v) => v.systolic >= 140 || v.diastolic >= 90;
    if (raised(a) && raised(b))
      add('bpPersistent', 'review', [a, b], { from: a.systolic + '/' + a.diastolic, to: b.systolic + '/' + b.diastolic });
    // A first raised reading is flagged by the single-visit rules; this catches the climb before it.
    else if (!raised(b) && (ds >= trendRules.bpRise.systolic || dd >= trendRules.bpRise.diastolic))
      add('bpRising', 'review', [a, b], { from: a.systolic + '/' + a.diastolic, to: b.systolic + '/' + b.diastolic });
  }

  const hb = anc.filter((v) => Number.isFinite(v.hb));
  if (hb.length >= 2) {
    const [a, b] = hb.slice(-2);
    if (a.hb - b.hb >= trendRules.hbDrop)
      add('hbFalling', 'review', [a, b], { from: a.hb, to: b.hb });
    else if (a.hb < trendRules.anaemia && b.hb < trendRules.anaemia)
      add('anaemiaPersistent', 'review', [a, b], { from: a.hb, to: b.hb });
  }

  if (household.lmp) {
    const weighed = anc
      .filter((v) => Number.isFinite(v.weight))
      .map((v) => ({ v, week: gestationAt(household.lmp, v.at)?.weeks }))
      .filter((x) => x.week != null && x.week >= trendRules.gainFromWeek);
    if (weighed.length >= 2) {
      const first = weighed[0],
        last = weighed.at(-1);
      const weeks = last.week - first.week;
      if (weeks >= 4) {
        const perWeek = (last.v.weight - first.v.weight) / weeks;
        if (perWeek < trendRules.lowGainPerWeek)
          add('weightLow', 'watch', [first.v, last.v], {
            gain: round1(last.v.weight - first.v.weight),
            weeks,
          });
      }
      const [p, q] = weighed.slice(-2);
      const gap = Math.max(1, q.week - p.week);
      if ((q.v.weight - p.v.weight) / gap > trendRules.highGainPerWeek)
        add('weightJump', 'review', [p.v, q.v], { gain: round1(q.v.weight - p.v.weight), weeks: gap });
    }
  }

  const iron = anc.filter((v) => typeof v.iron === 'boolean');
  if (iron.length >= 2 && iron.slice(-2).every((v) => v.iron === false))
    add('ironRepeated', 'watch', iron.slice(-2));

  if (!household.lmp) {
    if (anc.length) add('noLmp', 'watch', [anc.at(-1)]);
  } else {
    const delivered = ordered.some((v) => v.type === 'pnc');
    const week = gestationAt(household.lmp, now)?.weeks;
    if (!delivered && week != null) {
      for (const c of ancSchedule(household.lmp, visits, now)) {
        if (c.status === 'missed') add('ancMissed', 'review', [], { n: c.n });
        if (c.status === 'due') add('ancDue', 'watch', [], { n: c.n, to: c.to });
      }
      if (week >= trendRules.overdue) add('pastDue', 'urgent', [], { week });
      else if (week >= trendRules.pastDue) add('pastDue', 'review', [], { week });
      else if (
        week >= trendRules.nearTerm &&
        !ordered.some((v) => v.extra?.deliveryEscort === true)
      )
        add('birthPlan', 'watch', [], { week });
    }
  }
  // After delivery, the newborn's home visits and weight.
  if (household.birthDate) found.push(...newbornFindings(visits, household, now));
  return found.sort((a, b) => rank[a.severity] - rank[b.severity]);
}

export function trendSeverity(findings) {
  return findings.map((f) => f.severity).sort((a, b) => rank[a] - rank[b])[0] || null;
}
