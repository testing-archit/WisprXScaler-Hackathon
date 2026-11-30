import test from 'node:test';
import assert from 'node:assert/strict';
import { blockAnalytics, drillDown, womanStatus } from '../public/analytics.mjs';
import { seedVisits, households } from '../public/register.mjs';
import { seedHistory } from '../public/seed-history.mjs';

const now = new Date();
const visits = [...seedHistory(now), ...seedVisits(now)];

test('block figures from the practice register', () => {
  const a = blockAnalytics(households, visits, { now });
  const k = a.kpis;
  assert.equal(k.active, 25); // 30 practice women, 5 delivered
  assert.ok(k.highRisk >= 6 && k.highRisk <= k.active);
  assert.equal(k.urgent, 1); // Hb 6.8
  assert.equal(k.severeAnaemia, 1);
  assert.ok(k.ancOnTrack > 0 && k.ancOnTrack < 100);
  assert.ok(k.anaemia > 0 && k.anaemia < 100);
  assert.equal(a.byVillage.reduce((n, v) => n + v.total, 0), k.active);
  assert.equal(a.weekly.length, 8);
  assert.ok(a.weekly.at(-1).visits >= 30);
  assert.equal(a.workers.length, 5);
  assert.equal(a.workers.reduce((n, w) => n + w.women, 0), k.active);
  const groups = Object.fromEntries(a.byGroup.map((g) => [g.group, g.count]));
  assert.ok(groups.bp >= 2 && groups.anaemia >= 2 && groups.ancGap >= 1 && groups.nutrition >= 2);
});

test('drill-down returns the women behind a bar, highest risk first', () => {
  const a = blockAnalytics(households, visits, { now });
  const high = drillDown(a, { kind: 'highRisk' });
  assert.equal(high.length, a.kpis.highRisk);
  assert.equal(high[0].severity, 'urgent');
  const belwa = drillDown(a, { kind: 'village', value: 'Belwa' });
  assert.ok(belwa.every((w) => w.village === 'Belwa'));
  assert.ok(drillDown(a, { kind: 'group', value: 'bp' }).some((w) => w.id === 'home-2'));
  assert.deepEqual(drillDown(a, { kind: 'nope' }), []);
  const sunita = blockAnalytics(households, visits, { now, worker: 'Sunita Kumari' });
  assert.ok(sunita.women.every((w) => w.worker === 'Sunita Kumari'));
});

test('a woman with no LMP is not counted as on or off the ANC track', () => {
  const s = womanStatus({ id: 'x', village: 'V', worker: 'W' }, [{ id: 'a', person: 'x', at: now.toISOString(), symptoms: [] }], now);
  assert.equal(s.ancTracked, false);
  assert.equal(s.active, true);
});

test('newborns are counted with their home-visit record and risks', () => {
  const a = blockAnalytics(households, visits, { now });
  assert.equal(a.kpis.newborns, 5);
  assert.equal(a.kpis.hbncOnTrack, 80); // one mother missed the day-28 visit
  const newborn = a.byGroup.find((g) => g.group === 'newborn');
  assert.ok(newborn.count >= 3);
  assert.equal(drillDown(a, { kind: 'newborn' }).length, 5);
});
