import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateVisit,
  assignedTasks,
  unresolvedUrgent,
  planDate,
} from '../public/screening.mjs';
import { extract, findPeople } from '../public/extract.mjs';

test('demo screening honours both BP components at each boundary', () => {
  for (const [upper, lower, severity] of [
    [139, 89, 'incomplete'],
    [140, 89, 'prompt_review'],
    [139, 90, 'prompt_review'],
    [159, 109, 'prompt_review'],
    [160, 109, 'urgent'],
    [159, 110, 'urgent'],
  ]) {
    const result = evaluateVisit({
      id: 'v1',
      systolic: upper,
      diastolic: lower,
    });
    assert.equal(result.highestSeverity, severity);
    assert.equal(result.rulePackId, 'demo-v1');
    assert.equal(result.inputVisitVersionId, 'v1');
    assert.ok(result.incompleteFields.includes('dangerSignAssessment'));
  }
});

test('urgent signs are independent of BP and preserve other actions', () => {
  const result = evaluateVisit({ symptoms: ['vision'], iron: false });
  assert.deepEqual(
    result.triggers.map((t) => t.ruleId),
    ['D03', 'D05', 'D06'],
  );
  assert.equal(result.highestSeverity, 'urgent');
  assert.ok(result.incompleteFields.includes('bp'));
});

test('namesake fixture requires explicit village selection', () => {
  assert.equal(findPeople('Sunita Devi').length, 2);
  assert.deepEqual(
    extract(
      'Sunita Devi, seventh month, BP 140 by 90, swelling in feet, not taking iron tablets.',
      [],
      'en',
    ),
    {
      month: 7,
      systolic: 140,
      diastolic: 90,
      iron: false,
      symptoms: ['swelling'],
    },
  );
});

test('work plan respects Kolkata midnight, overdue dates, completion and stable order', () => {
  const now = new Date('2026-11-28T19:00:00Z');
  const visit = (id, due, extra) => ({
    id,
    at: now.toISOString(),
    followUp: { due },
    ...extra,
  });
  const rows = [
    visit('z', '2026-11-29'),
    visit('a', '2026-11-29'),
    visit('late', '2026-11-28'),
    visit('urgent', '2026-11-30', { systolic: 165 }),
    visit('closed', '', {
      followUp: { due: '2026-11-29', completedAt: now.toISOString() },
    }),
  ];
  assert.equal(planDate(0, now), '2026-11-29');
  assert.deepEqual(
    assignedTasks(rows, 'today', now).map((v) => v.id),
    ['late', 'a', 'z'],
  );
  assert.deepEqual(
    assignedTasks(rows, 'tomorrow', now).map((v) => v.id),
    ['urgent'],
  );
  assert.deepEqual(
    unresolvedUrgent(rows).map((v) => v.id),
    ['urgent'],
  );
});

test('specific swelling and danger signs must be explicitly recorded', () => {
  const ids = (...symptoms) =>
    evaluateVisit({ symptoms }).triggers.map((t) => t.ruleId);
  assert.deepEqual(ids('swelling'), ['D06']);
  assert.deepEqual(ids('facialSwelling'), ['D04', 'D06']);
  assert.deepEqual(ids('heavyBleeding', 'generalSwelling'), ['D03', 'D06']);
  assert.deepEqual(ids('abdominalPain'), ['D06']);
  assert.deepEqual(ids('severeUpperPain'), ['D03', 'D06']);
});

test('screening level never falls below the register rules behind the 108 screen', () => {
  const fixture = evaluateVisit({
    id: 'fixture',
    systolic: 140,
    diastolic: 90,
    symptoms: ['swelling'],
    iron: false,
  });
  assert.equal(fixture.highestSeverity, 'urgent');
  assert.deepEqual(
    fixture.registerFlags.map((f) => [f.ruleId, f.severity]),
    [
      ['bp', 'prompt_review'],
      ['swellingBp', 'urgent'],
    ],
  );
  assert.deepEqual(
    fixture.triggers.map((t) => t.ruleId),
    ['D02', 'D05', 'D06'],
  );
  assert.equal(evaluateVisit({ hb: 6.5 }).highestSeverity, 'urgent');
  assert.equal(evaluateVisit({ symptoms: ['abdominalPain'] }).highestSeverity, 'prompt_review');
});
