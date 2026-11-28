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
