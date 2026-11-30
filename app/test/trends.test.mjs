import test from 'node:test';
import assert from 'node:assert/strict';
import { gestationAt, eddFrom, trimester, ancSchedule } from '../public/pregnancy.mjs';
import { trendFindings, trendSeverity } from '../public/trends.mjs';
import { seedHistory, practiceDetails, currentWeek } from '../public/seed-history.mjs';
import { seedVisits, households } from '../public/register.mjs';
import { practiceHouseholds } from '../public/demo-data.mjs';

const lmp = '2026-05-01';
const at = (week, extra = {}) => ({
  id: 'w' + week,
  at: new Date(Date.parse(lmp) + week * 7 * 86400000 + 5 * 3600000).toISOString(),
  type: 'anc',
  symptoms: [],
  ...extra,
});

test('gestation, due date and trimester from the LMP', () => {
  assert.deepEqual(gestationAt(lmp, new Date('2026-07-24T10:00:00Z')), { weeks: 12, days: 0, total: 84 });
  assert.equal(gestationAt(lmp, new Date('2026-04-01')), null);
  assert.equal(eddFrom(lmp), '2027-02-05');
  assert.deepEqual([13, 14, 27, 28].map(trimester), [1, 2, 2, 3]);
});

test('ANC schedule marks done, missed, due and upcoming contacts', () => {
  const now = new Date(Date.parse(lmp) + 30 * 7 * 86400000);
  const s = ancSchedule(lmp, [at(9), at(29), at(29.5, { id: 'extra' })], now);
  assert.deepEqual(s.map((c) => c.status), ['done', 'missed', 'done', 'upcoming']);
  assert.equal(s[0].visitId, 'w9');
  assert.equal(s[2].visitId, 'w29');
  assert.equal(s[1].from, '2026-08-07');
  const dueNow = ancSchedule(lmp, [at(9)], new Date(Date.parse(lmp) + 20 * 7 * 86400000));
  assert.deepEqual(dueNow.map((c) => c.status), ['done', 'due', 'upcoming', 'upcoming']);
});

test('trend rules fire on the pattern across visits, with evidence', () => {
  const now = new Date(Date.parse(lmp) + 25 * 7 * 86400000);
  // Schedule findings are covered below; here only the measurement patterns.
  const ids = (visits, h = { lmp }) =>
    trendFindings(visits, h, now)
      .map((f) => f.id)
      .filter((id) => !id.startsWith('anc'));
  assert.deepEqual(ids([at(16, { systolic: 142, diastolic: 90 }), at(22, { systolic: 146, diastolic: 92 })]), ['bpPersistent']);
  assert.deepEqual(ids([at(16, { systolic: 108, diastolic: 70 }), at(22, { systolic: 126, diastolic: 80 })]), ['bpRising']);
  // A first raised reading is the single-visit rule's job, not a trend.
  assert.deepEqual(ids([at(16, { systolic: 120, diastolic: 78 }), at(22, { systolic: 148, diastolic: 94 })]), []);
  const hb = trendFindings([at(16, { hb: 9.8 }), at(22, { hb: 8.1 })], { lmp }, now).filter(
    (f) => !f.id.startsWith('anc'),
  );
  assert.deepEqual(hb.map((f) => [f.id, f.evidence, f.values]), [['hbFalling', ['w16', 'w22'], { from: 9.8, to: 8.1 }]]);
  assert.deepEqual(ids([at(16, { hb: 10.6 }), at(22, { hb: 10.1 })]), ['anaemiaPersistent']);
  assert.deepEqual(ids([at(14, { weight: 50 }), at(22, { weight: 50.8 })]), ['weightLow']);
  assert.deepEqual(ids([at(20, { weight: 50 }), at(21, { weight: 51.5 })]), ['weightJump']);
  assert.deepEqual(ids([at(16, { iron: false }), at(22, { iron: false })]), ['ironRepeated']);
  assert.deepEqual(ids([at(16)], {}), ['noLmp']);
});

test('schedule, term and due-date findings follow the calendar', () => {
  const week = (n) => new Date(Date.parse(lmp) + n * 7 * 86400000);
  const f = (n, visits = [at(9)]) => trendFindings(visits, { lmp }, week(n)).map((x) => x.id + ':' + x.severity);
  assert.deepEqual(f(20), ['ancDue:watch']);
  assert.deepEqual(f(27), ['ancMissed:review']);
  assert.deepEqual(f(37, [at(9), at(20), at(30)]), ['ancDue:watch', 'birthPlan:watch']);
  assert.deepEqual(f(37, [at(9), at(20), at(30), at(36, { extra: { deliveryEscort: true } })]), []);
  assert.deepEqual(f(40, [at(9), at(20), at(30), at(36)]), ['pastDue:review']);
  assert.deepEqual(f(41, [at(9), at(20), at(30), at(36)])[0], 'pastDue:urgent');
  assert.equal(trendSeverity(trendFindings([at(9)], { lmp }, week(41))), 'urgent');
});

test('practice register carries a dated history with deliberate patterns', () => {
  const base = new Date();
  const history = seedHistory(base);
  const latest = seedVisits(base);
  const all = [...history, ...latest];
  assert.ok(history.length >= 40);
  assert.equal(new Set(all.map((v) => v.id)).size, all.length);
  const findings = (i) => {
    const p = practiceHouseholds[i];
    return trendFindings(all.filter((v) => v.person === p.id), practiceDetails(i, base), base).map((f) => f.id);
  };
  assert.ok(findings(1).includes('bpPersistent'));
  assert.ok(findings(7).includes('bpRising'));
  assert.ok(findings(8).includes('hbFalling'));
  assert.ok(findings(20).includes('anaemiaPersistent'));
  assert.ok(findings(2).includes('weightLow'));
  assert.ok(findings(6).includes('ironRepeated'));
  assert.ok(findings(10).includes('ancMissed'));
  // Every earlier visit is before her latest one and inside the pregnancy.
  for (const v of history) {
    const i = practiceHouseholds.findIndex((p) => p.id === v.person);
    const last = latest.find((l) => l.person === v.person);
    assert.ok(v.at < last.at, v.id);
    assert.ok(v.at.slice(0, 10) >= practiceDetails(i, base).lmp, v.id);
  }
  assert.equal(households.find((h) => h.id === 'home-1').lmp, practiceDetails(0, base).lmp);
  assert.equal(currentWeek(0), 14);
});
