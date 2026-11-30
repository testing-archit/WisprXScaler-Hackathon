import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { wfaZ, wfaWeightAt, wfaCategory, ageMonths, growthStatus, childWeighings, parseWeighing, seedChildren, newbornChildren, validGrowthEvent } from '../public/growth.mjs';
import { households, workers } from '../public/register.mjs';

const ref = JSON.parse(readFileSync(new URL('./who-wfa-reference.json', import.meta.url)));

test('z-scores reproduce the WHO tables at every month, for boys and girls', () => {
  for (const [sex, rows] of [['male', ref.boys], ['female', ref.girls]])
    for (const [month, sd3neg, sd2neg, median] of rows) {
      // Table weights are rounded to 0.1 kg, so allow that much.
      assert.ok(Math.abs(wfaWeightAt(sex, month, -2) - sd2neg) <= 0.051, sex + ' ' + month + ' -2SD');
      assert.ok(Math.abs(wfaWeightAt(sex, month, -3) - sd3neg) <= 0.051, sex + ' ' + month + ' -3SD');
      assert.ok(Math.abs(wfaWeightAt(sex, month, 0) - median) <= 0.051, sex + ' ' + month + ' median');
    }
  assert.equal(wfaZ('male', 12, wfaWeightAt('male', 12, -2.5)), -2.5);
  assert.equal(wfaZ('female', 70, 15), null);
  assert.deepEqual([-3.2, -2.4, -1].map(wfaCategory), ['severe', 'moderate', 'normal']);
});

test('growth status finds underweight, faltering and a weighing due', () => {
  const now = new Date('2026-11-30T10:00:00Z');
  const child = { id: 'c', sex: 'male', birthDate: '2025-11-30' }; // 12 months
  const at = (daysAgo) => new Date(now.getTime() - daysAgo * 86400000).toISOString();
  const w = (daysAgo, weight) => ({ id: 'w' + daysAgo, at: at(daysAgo), weight });
  assert.deepEqual(growthStatus(child, [w(5, 9.6)], now).findings, []);
  assert.equal(growthStatus(child, [w(5, 7.6)], now).category, 'moderate');
  assert.equal(growthStatus(child, [w(5, 6.6)], now).findings[0].id, 'severeUnderweight');
  assert.ok(growthStatus(child, [w(35, 9.4), w(5, 9.3)], now).findings.some((f) => f.id === 'faltering'));
  assert.ok(growthStatus(child, [w(50, 9.4)], now).findings.some((f) => f.id === 'weighingDue'));
  assert.ok(Math.abs(ageMonths('2025-11-30', now) - 12) < 0.05);
});

test('practice children carry the seeded patterns, and weights are parsed by voice', () => {
  const now = new Date();
  const { children, weights } = seedChildren(households, now);
  assert.equal(children.length, 10);
  const statuses = children.map((c) => growthStatus(c, childWeighings(c, weights), now));
  assert.equal(statuses.filter((s) => s.category === 'severe').length, 1);
  assert.equal(statuses.filter((s) => s.category === 'moderate').length, 1);
  assert.ok(statuses.some((s) => s.findings.some((f) => f.id === 'faltering')));
  assert.ok(weights.every((e) => validGrowthEvent(e, workers, households, children)));
  const babies = newbornChildren(households);
  assert.equal(babies.length, 5);
  const all = [...children, ...babies];
  assert.deepEqual(parseWeighing('Golu ka wazan saade aath kilo', all), { child: children[0].id, weight: 8.5 });
  assert.deepEqual(parseWeighing('गोलू का वज़न नौ किलो', all), { child: children[0].id, weight: 9 });
  // Hindi number words with the app set to English.
  assert.deepEqual(parseWeighing('Golu ka wazan saade aath kilo', all, 'en'), { child: children[0].id, weight: 8.5 });
  assert.equal(parseWeighing('Rekha Devi, BP 140 by 90', all), null);
  // Her own weight is not her child's; her daughter's is.
  assert.equal(parseWeighing('Rekha ka wazan 55 kilo', all).child, null);
  assert.equal(parseWeighing('Rekha ke bete ka wazan 9 kilo', all).child, 'child-home-1');
});
