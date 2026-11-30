import test from 'node:test';
import assert from 'node:assert/strict';
import { parseTask } from '../public/task-voice.mjs';

test('spoken follow-up tasks keep the action and resolve a Kolkata due date', () => {
  // 30 Nov 2026, 11:30 IST
  const now = new Date('2026-11-30T06:00:00Z');
  for (const [words, action, due] of [
    ['Kal tak BP dobara check karo', 'BP dobara check karo', '2026-12-01'],
    ['Recheck Hb in three days.', 'Recheck Hb', '2026-12-03'],
    ['teen din mein iron ki goli ke baare mein poochho', 'Iron ki goli ke baare mein poochho', '2026-12-03'],
    ['परसों पीएचसी ले जाएँ', 'पीएचसी ले जाएँ', '2026-12-02'],
    ['अगले हफ्ते वज़न देखें।', 'वज़न देखें', '2026-12-07'],
    ['5 din baad Hb test', 'Hb test', '2026-12-05'],
    ['aaj hi PHC bhejo', 'PHC bhejo', '2026-11-30'],
    ['BP dobara check karo', 'BP dobara check karo', null],
  ])
    assert.deepEqual(parseTask(words, now), { action, due }, words);
  // 23:30 IST is still 30 Nov in Kolkata although it is 18:00 UTC.
  assert.equal(parseTask('kal', new Date('2026-11-30T18:00:00Z')).due, '2026-12-01');
  assert.equal(parseTask('kal', new Date('2026-11-30T18:31:00Z')).due, '2026-12-02');
});
