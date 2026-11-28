import test from 'node:test';
import assert from 'node:assert/strict';
import { menstrualDate, gestation, validRegistration } from '../public/registration.mjs';
test('voice LMP accepts elapsed months and the most recent named date', () => {
  const now = new Date(2026, 10, 28, 12);
  assert.equal(menstrualDate('teen mahine pehle', 'hi', now), '2026-08-28');
  assert.equal(menstrualDate('15 August ko', 'hi', now), '2026-08-15');
  assert.equal(menstrualDate('2026-02-31', 'en', now), null);
  assert.equal(gestation('2026-08-15', now).edd, '2027-05-22');
  assert.equal(
    validRegistration({ name: 'Demo', village: 'Practice', worker: 'Practice ASHA', age: 25 }),
    true,
  );
});
