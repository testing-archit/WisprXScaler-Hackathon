import test from 'node:test';
import assert from 'node:assert/strict';
import { rules } from '../public/rules.config.mjs';
const pairs = {
  age: [
    [{ age: 17 }, { age: 36 }],
    [{ age: 18 }, { age: 35 }, {}],
  ],
  bp: [[{ systolic: 140 }, { diastolic: 90 }], [{ systolic: 139, diastolic: 89 }]],
  severeHb: [[{ hb: 6.99 }], [{ hb: 7 }, {}]],
  lowHb: [
    [{ hb: 7 }, { hb: 10.99 }],
    [{ hb: 11 }, { hb: 6.99 }, {}],
  ],
  swellingBp: [
    [{ systolic: 140, symptoms: ['swelling'] }],
    [{ systolic: 139, symptoms: ['swelling'] }, { systolic: 140 }],
  ],
};
for (const [id, field, yes, no] of [
  ['highFever', 'motherTemperature', [38], [37.9]],
  ['lowBirthWeight', 'babyWeight', [2.499], [2.5]],
  ['babyHeat', 'babyTemperature', [35.4, 37.5], [35.5, 37.4]],
  ['fastBreathing', 'breaths', [60, 61], [59]],
])
  pairs[id] = [
    yes.map((v) => ({ extra: { [field]: v } })),
    no.map((v) => ({ extra: { [field]: v } })),
  ];
for (const r of rules)
  test('rule ' + r.id + ' boundaries and empty observation', () => {
    const binary = ['notFeeding', 'jaundice', 'cord', 'feedingProblem'].includes(r.id);
    const [yes, no] =
      pairs[r.id] ||
      (binary
        ? [[{ extra: { [r.id]: true } }], [{ extra: { [r.id]: false } }]]
        : [[{ symptoms: [r.id] }], [{ symptoms: [] }]]);
    for (const v of yes) assert.ok(r.condition(v));
    for (const v of [{}, ...no]) assert.ok(!r.condition(v));
    assert.ok(Object.values(r.label).every(Boolean));
  });
