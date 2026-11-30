import test from 'node:test';
import assert from 'node:assert/strict';
import { taskIntent, taskFor, openTasks, saidYes } from '../public/tasks.mjs';

const task = (id, person, due, completedAt = null) => ({
  id,
  person,
  followUp: { action: 'Recheck BP', due, completedAt },
});

test('spoken task phrases in Hindi, Hinglish and English', () => {
  for (const words of ['Rekha ka kaam ho gaya', 'रेखा का काम हो गया।', 'task done', 'BP check kar diya'])
    assert.equal(taskIntent(words), 'done', words);
  for (const words of ['Mere kaam batao?', 'मेरे काम बताओ', 'my tasks'])
    assert.equal(taskIntent(words), 'list', words);
  for (const words of ['Rekha Devi, saatvan mahina, BP 140 by 90', 'kal kiske ghar jaana hai'])
    assert.equal(taskIntent(words), null, words);
});

test('a spoken completion picks one open task or asks', () => {
  const visits = [
    task('a', 'home-1', '2026-11-30'),
    task('b', 'home-2', '2026-11-29'),
    task('c', 'home-3', '2026-11-28', '2026-11-29T10:00:00Z'),
    { id: 'd', person: 'home-4' },
  ];
  assert.deepEqual(
    openTasks(visits).map((v) => v.id),
    ['b', 'a'],
  );
  assert.equal(taskFor('Rekha ka kaam ho gaya', visits).visit?.id, 'a');
  assert.deepEqual(
    taskFor('kaam ho gaya', visits).choices.map((v) => v.id),
    ['b', 'a'],
  );
  assert.equal(taskFor('kaam ho gaya', [visits[0]]).visit.id, 'a');
  assert.deepEqual(taskFor('Sita ka kaam ho gaya', visits).choices, []);
});

test('haan confirms a task even when the app is in English', () => {
  assert.equal(saidYes('haan', 'en'), true);
  assert.equal(saidYes('yes', 'en'), true);
  assert.equal(saidYes('हाँ', 'hi'), true);
  assert.equal(saidYes('nahi', 'en'), false);
});
