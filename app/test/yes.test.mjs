import test from 'node:test';
import assert from 'node:assert/strict';
import { saidYes } from '../public/tasks.mjs';
import { commandFor } from '../public/voice/commands.mjs';

test('a Hindi yes is heard whichever nasal mark the speech service writes', () => {
  for (const a of ['हाँ', 'हां', 'हां.', 'हां।']) {
    assert.equal(commandFor(a, 'hi'), 'yes', a);
    assert.equal(saidYes(a, 'hi'), true, a);
  }
});

test('a yes followed only by polite words is still a yes', () => {
  for (const a of ['हां, सही है।', 'हाँ जी', 'haan ji', 'Haan sahi hai', 'Yes, correct'])
    assert.equal(saidYes(a, 'hi'), true, a);
});

test('a no, or a yes that goes on to correct something, is not a yes', () => {
  for (const a of ['नहीं', 'nahi', 'हां पर BP गलत है', 'haan lekin naam galat hai', ''])
    assert.equal(saidYes(a, 'hi'), false, a);
});
