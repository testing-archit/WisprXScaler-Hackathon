import test from 'node:test';
import assert from 'node:assert/strict';
import { extractType, validateExtra } from '../public/visit-types.mjs';
test('newborn weights preserve the grams unit and do not imply maternal weight', () => {
  assert.equal(extractType('PNC baby do kilo tees gram', 'hi').extra.babyWeight, 2.03);
  assert.equal(extractType('baby dhai kilo', 'hi').extra.babyWeight, 2.5);
});
test('vaccination status needs the dose and an explicit action', () => {
  const v = extractType('BCG pending', 'en');
  assert.deepEqual(v, {
    type: 'immunisation',
    extra: { doseName: 'BCG', doseStatus: 'pendingDose' },
  });
  assert.equal(validateExtra(v), '');
  assert.equal(validateExtra({ type: 'immunisation', extra: { doseName: 'BCG' } }), 'doseName');
  assert.deepEqual(extractType('ANC ultrasound not done', 'en').extra, { ultrasound: false });
});

import { dueDate } from '../public/immunisation.mjs';
test('immunisation windows use weeks and calendar months including leap years', () => {
  assert.equal(dueDate('2024-01-31', 'weeksUnit', 6), '2024-03-13');
  assert.equal(dueDate('2024-01-31', 'monthsUnit', 1), '2024-02-29');
  assert.equal(dueDate('2024-02-29', 'yearsUnit', 1), '2025-02-28');
});
test('vaccination birth date must be real and explicitly linked to the child', () => {
  const visit = extractType('BCG given, date of birth 2024-02-29', 'en');
  assert.equal(visit.extra.birthDate, '2024-02-29');
  assert.equal(validateExtra(visit), '');
  visit.extra.birthDate = '2025-02-29';
  assert.equal(validateExtra(visit), 'birthDate');
  assert.equal(extractType('BCG pending 2024-08-06', 'en').extra.birthDate, undefined);
});
test('maternal Td injection stays antenatal and previously confirmed Td doses remain valid', () => {
  assert.equal(extractType('Td injection given', 'en').type, 'anc');
  assert.equal(
    validateExtra({ type: 'immunisation', extra: { doseName: 'Td', doseStatus: 'given' } }),
    '',
  );
});
