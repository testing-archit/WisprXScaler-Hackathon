import test from 'node:test';
import assert from 'node:assert/strict';
import { priorityList, weeklyCount } from '../public/planner.mjs';
test('urgent cases precede overdue and due households and counts deduplicate visits', () => {
  const base = new Date(2026, 10, 28, 12),
    rows = [
      { person: 'a', at: base.toISOString(), next: '2026-11-29', symptoms: ['bleeding'] },
      { person: 'b', at: base.toISOString(), next: '2026-11-25', symptoms: [] },
      { person: 'c', at: base.toISOString(), next: '2026-11-28', symptoms: [] },
    ];
  assert.deepEqual(
    priorityList(rows, 'today', base).map((v) => v.person),
    ['a', 'b', 'c'],
  );
  assert.equal(weeklyCount([...rows, rows[0]], base), 1);
});
