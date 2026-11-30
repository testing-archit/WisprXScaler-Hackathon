import { findFlags, highestSeverity } from './rules.config.mjs';
import { trendFindings, trendSeverity } from './trends.mjs';
import { ancSchedule } from './pregnancy.mjs';
import { hbncSchedule } from './hbnc.mjs';
import { fpStatus } from './fp.mjs';
import { growthStatus, childWeighings } from './growth.mjs';
import { planDate } from './screening.mjs';

// Block-level figures for the ANM or PHC medical officer, computed from the
// shared register. Pure, so the same numbers can be tested and exported.
const rank = { urgent: 0, review: 1, watch: 2 };
const worst = (...l) => l.filter(Boolean).sort((a, b) => rank[a] - rank[b])[0] || null;

// Groups for the "what are the risks" chart. Single-visit rules and trend
// findings that mean the same thing are counted together, once per woman.
export const riskGroups = {
  bp: ['bp', 'swellingBp', 'bpPersistent', 'bpRising'],
  anaemia: ['severeHb', 'lowHb', 'hbFalling', 'anaemiaPersistent'],
  dangerSign: ['bleeding', 'headache', 'vision', 'seizures', 'movement', 'leakingWater', 'breathless', 'highFever'],
  ancGap: ['ancMissed', 'pastDue'],
  nutrition: ['weightLow', 'weightJump', 'ironRepeated'],
  history: ['age', 'caesarean', 'stillbirth'],
  newborn: ['newbornLoss', 'newbornNotRegained', 'hbncMissed', 'lowBirthWeight', 'babyHeat', 'notFeeding', 'fastBreathing', 'jaundice', 'cord', 'feedingProblem'],
};
const groupOf = (id) => Object.keys(riskGroups).find((g) => riskGroups[g].includes(id)) || null;

export function womanStatus(h, visits, now = new Date()) {
  const mine = visits.filter((v) => v.person === h.id).sort((a, b) => a.at.localeCompare(b.at));
  const latest = mine.at(-1) || null;
  const delivered = !!h.delivered || mine.some((v) => v.type === 'pnc');
  const findings = trendFindings(mine, h, now);
  const flagIds = latest ? findFlags(latest).map((r) => r.id) : [];
  const schedule = h.lmp && !delivered ? ancSchedule(h.lmp, mine, now) : [];
  const hbReadings = mine.filter((v) => Number.isFinite(v.hb));
  const hbnc = h.birthDate ? hbncSchedule(h.birthDate, mine, now) : [];
  return {
    id: h.id,
    village: h.village,
    worker: h.worker,
    active: !delivered && mine.length > 0,
    delivered,
    visits: mine,
    latest,
    severity: worst(latest ? highestSeverity(latest) : null, trendSeverity(findings)),
    groups: [...new Set([...flagIds, ...findings.map((f) => f.id)].map(groupOf).filter(Boolean))],
    ancMissed: schedule.filter((c) => c.status === 'missed').length,
    ancTracked: schedule.length > 0,
    latestHb: hbReadings.at(-1)?.hb ?? null,
    newborn: hbnc.length > 0,
    hbncMissed: hbnc.filter((c) => c.status === 'missed').length,
  };
}

export function blockAnalytics(households, visits, { now = new Date(), worker = '', fp = [], growth = [], children = [] } = {}) {
  const women = households
    .filter((h) => !h.legacy && (!worker || h.worker === worker))
    .map((h) => womanStatus(h, visits, now))
    .filter((w) => w.visits.length);
  const active = women.filter((w) => w.active);
  const highRisk = active.filter((w) => w.severity === 'urgent' || w.severity === 'review');
  const tracked = active.filter((w) => w.ancTracked);
  const withHb = active.filter((w) => w.latestHb != null);
  const today = planDate(0, now);
  const openTasks = women.flatMap((w) => w.visits).filter((v) => v.followUp && !v.followUp.completedAt);

  const villages = [...new Set(women.map((w) => w.village))].sort();
  const byVillage = villages.map((village) => {
    const here = active.filter((w) => w.village === village);
    return {
      village,
      urgent: here.filter((w) => w.severity === 'urgent').length,
      review: here.filter((w) => w.severity === 'review').length,
      total: here.length,
    };
  });

  const newborns = women.filter((w) => w.newborn);
  const byGroup = Object.keys(riskGroups)
    .map((group) => ({
      group,
      count: (group === 'newborn' ? newborns : active).filter((w) => w.groups.includes(group)).length,
    }))
    .sort((a, b) => b.count - a.count);

  // Visits per week for the last eight weeks, oldest first; weeks end on today.
  const weekly = Array.from({ length: 8 }, (_, k) => {
    const end = new Date(now.getTime() - (7 - k) * 7 * 86400000);
    const start = new Date(end.getTime() - 7 * 86400000);
    const inWeek = women
      .flatMap((w) => w.visits)
      .filter((v) => v.at > start.toISOString() && v.at <= end.toISOString());
    return {
      end: planDate(0, end),
      visits: inWeek.length,
      flagged: inWeek.filter((v) => highestSeverity(v)).length,
    };
  });

  const workers = [...new Set(women.map((w) => w.worker))].map((name) => {
    const mine = women.filter((w) => w.worker === name);
    const monthAgo = new Date(now.getTime() - 30 * 86400000).toISOString();
    return {
      worker: name,
      women: mine.filter((w) => w.active).length,
      visits30: mine.flatMap((w) => w.visits).filter((v) => v.at >= monthAgo).length,
      highRisk: mine.filter((w) => w.active && (w.severity === 'urgent' || w.severity === 'review')).length,
      ancMissed: mine.reduce((n, w) => n + w.ancMissed, 0),
      overdueTasks: mine
        .flatMap((w) => w.visits)
        .filter((v) => v.followUp && !v.followUp.completedAt && v.followUp.due < today).length,
    };
  });

  const pct = (a, b) => (b ? Math.round((a / b) * 100) : null);
  return {
    women,
    kpis: {
      active: active.length,
      highRisk: highRisk.length,
      urgent: active.filter((w) => w.severity === 'urgent').length,
      ancOnTrack: pct(tracked.filter((w) => !w.ancMissed).length, tracked.length),
      anaemia: pct(withHb.filter((w) => w.latestHb < 11).length, withHb.length),
      severeAnaemia: withHb.filter((w) => w.latestHb < 7).length,
      awaitingReview: women.flatMap((w) => w.visits).filter((v) => highestSeverity(v) && !v.reviewed).length,
      openTasks: openTasks.length,
      overdueTasks: openTasks.filter((v) => v.followUp.due < today).length,
      referralsReached: women.flatMap((w) => w.visits).filter((v) => ['reached', 'seen'].includes(v.referral)).length,
      fpPostpartum: pct(
        newborns.filter((w) => {
          const c = fpStatus(fp, households.find((h) => h.id === w.id), now).current;
          return c && c.method !== 'none';
        }).length,
        newborns.length,
      ),
      fpOverdue: women.filter((w) => fpStatus(fp, households.find((h) => h.id === w.id), now).need === 'overdue').length,
      ...under5(children.filter((c) => !worker || c.worker === worker), growth, visits, now),
      newborns: newborns.length,
      hbncOnTrack: pct(newborns.filter((w) => !w.hbncMissed).length, newborns.length),
      referralsOpen: women.flatMap((w) => w.visits).filter((v) => v.referral === 'referred').length,
    },
    byVillage,
    byGroup,
    weekly,
    workers,
  };
}

// The women behind one bar of a chart, highest risk first.
export function drillDown(analytics, { kind, value }) {
  const pick = {
    village: (w) => w.active && w.village === value && (w.severity === 'urgent' || w.severity === 'review'),
    group: (w) => (value === 'newborn' ? w.newborn : w.active) && w.groups.includes(value),
    newborn: (w) => w.newborn,
    worker: (w) => w.worker === value && w.active,
    highRisk: (w) => w.active && (w.severity === 'urgent' || w.severity === 'review'),
    ancMissed: (w) => w.active && w.ancMissed > 0,
    anaemia: (w) => w.active && w.latestHb != null && w.latestHb < 11,
  }[kind];
  return pick
    ? analytics.women.filter(pick).sort((a, b) => (rank[a.severity] ?? 3) - (rank[b.severity] ?? 3))
    : [];
}

// Under-five weight-for-age across the block.
function under5(children, growth, visits, now) {
  const statuses = children.map((c) => growthStatus(c, childWeighings(c, growth, visits), now)).filter((s) => s.under5);
  const weighed = statuses.filter((s) => s.last && now.getTime() - Date.parse(s.last.at) <= 31 * 86400000).length;
  const withZ = statuses.filter((s) => s.z != null);
  return {
    under5: statuses.length,
    underweight: withZ.length ? Math.round((withZ.filter((s) => s.z < -2).length / withZ.length) * 100) : null,
    severeUnderweight: withZ.filter((s) => s.z < -3).length,
    weighedMonth: statuses.length ? Math.round((weighed / statuses.length) * 100) : null,
  };
}
