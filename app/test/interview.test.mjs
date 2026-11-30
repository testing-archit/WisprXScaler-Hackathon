import test from 'node:test';
import assert from 'node:assert/strict';
import { interviewSteps, answerStep, applyAnswer, implausible, dangerSigns } from '../public/interview.mjs';

test('the interview asks only what the draft still lacks, in clinical order', () => {
  const blank = { person: '', systolic: null, diastolic: null, hb: null, weight: null, symptoms: [], iron: null };
  assert.deepEqual(interviewSteps(blank), ['person', 'bp', 'hb', 'weight', ...dangerSigns.map((s) => 'sign:' + s), 'iron']);
  const said = { ...blank, person: 'home-1', systolic: 140, diastolic: 90, symptoms: ['swelling'], iron: false };
  assert.deepEqual(interviewSteps(said), ['hb', 'weight', ...dangerSigns.filter((s) => s !== 'swelling').map((s) => 'sign:' + s)]);
});

test('spoken answers in Hindi, Hinglish and English', () => {
  const set = (step, words, code = 'hi') => answerStep(step, words, code).changes;
  assert.deepEqual(set('bp', 'ek sau bees by assi'), { systolic: 120, diastolic: 80 });
  assert.deepEqual(set('bp', '130/85 mmHg', 'en'), { systolic: 130, diastolic: 85 });
  assert.deepEqual(set('hb', 'saade nau'), { hb: 9.5 });
  assert.deepEqual(set('weight', '55 kilo'), { weight: 55 });
  assert.deepEqual(set('weight', 'pachpan kg'), { weight: 55 });
  assert.deepEqual(set('sign:bleeding', 'ji haan'), { addSymptom: 'bleeding' });
  assert.deepEqual(set('sign:headache', 'koi nahi'), { denied: 'headache' });
  assert.deepEqual(set('sign:vision', 'नहीं'), { denied: 'vision' });
  assert.deepEqual(set('iron', 'haan'), { iron: true });
  assert.deepEqual(set('iron', 'No', 'en'), { iron: false });
  assert.deepEqual(set('person', 'Rekha Devi'), { person: 'home-1' });
  assert.equal(answerStep('person', 'Sunita Devi').choices.length, 2);
  for (const [words, action] of [['pata nahi', 'skip'], ['चोड़ो', 'unclear'], ['dobara bolo', 'repeat'], ['ruko', 'stop'], ['', 'unclear'], ['banana', 'unclear']])
    assert.equal(answerStep('hb', words).action, action, words);
  assert.equal(answerStep('sign:fever', 'maybe').action, 'unclear');
});

test('answers fold into the draft, and odd values are flagged for a second listen', () => {
  let d = { symptoms: [], asked: [] };
  d = applyAnswer(d, { changes: { addSymptom: 'bleeding' } });
  d = applyAnswer(d, { changes: { denied: 'fever' } });
  d = applyAnswer(d, { changes: { hb: 9.5 } });
  assert.deepEqual(d, { symptoms: ['bleeding'], asked: ['bleeding', 'fever'], hb: 9.5 });
  assert.equal(implausible('bp', { systolic: 300, diastolic: 90 }), true);
  assert.equal(implausible('bp', { systolic: 90, diastolic: 120 }), true);
  assert.equal(implausible('bp', { systolic: 140, diastolic: 90 }), false);
  assert.equal(implausible('hb', { hb: 25 }), true);
  assert.equal(implausible('weight', { weight: 52 }), false);
});
