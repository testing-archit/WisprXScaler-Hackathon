import test from 'node:test';
import assert from 'node:assert/strict';
import { earnedActivities } from '../public/incentives.config.mjs';
test('incentives count completed activities once in the selected calendar month', () => {
  const at = '2026-11-28T12:00:00Z',
    visit = { id: 'v', person: 'h', at, type: 'pnc', extra: { deliveryEscort: true } };
  const rows = earnedActivities(
    [{ id: 'h', at, confirmed: true, worker: 'a' }],
    [
      visit,
      visit,
      { ...visit, id: 'i', type: 'immunisation', extra: { doseStatus: 'pendingDose' } },
    ],
    'a',
    new Date(at),
  );
  assert.deepEqual(
    rows.map((r) => r.key),
    ['registration', 'deliveryEscort', 'pnc'],
  );
});
