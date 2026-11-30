import test from 'node:test';
import assert from 'node:assert/strict';
import { ask, answerText, askIntent, answers } from '../public/ask.mjs';

test('questions in Hindi, Hinglish and English find the checked answer', () => {
  const best = (q) => ask(q).best?.id ?? null;
  for (const [q, id] of [
    ['BP 150 ho to kya karein?', 'bpHigh'],
    ['बीपी ज़्यादा हो तो क्या करें', 'bpHigh'],
    ['iron ki goli kab se deni hai', 'ironWhen'],
    ['calcium ki goli kitni', 'calcium'],
    ['TT ka teeka kab lagta hai', 'td'],
    ['kitni baar jaanch karani hai', 'ancSchedule'],
    ['khoon ki kami mein kya khana chahiye', 'anaemiaFood'],
    ['bachche ko pani pilana chahiye kya', 'breastfeeding'],
    ['navjat mein khatra kab hai', 'newbornDanger'],
    ['How many times should the HBNC visits be done', 'hbncVisits'],
    ['delivery ke liye gaadi muft hai kya', 'jssk'],
    ['copper t kab lagwa sakte hain', 'spacing'],
    ['what are the danger signs in pregnancy', 'dangerSigns'],
  ])
    assert.equal(best(q), id, q);
});

test('unrelated questions are sent to the ANM, never guessed', () => {
  assert.equal(ask('cricket match kab hai').best, null);
  assert.equal(ask('').best, null);
  assert.match(answerText(null, 'hi'), /एएनएम/);
  assert.match(answerText(null, 'en'), /ask your ANM/);
});

test('every answer has Hindi, English and a source', () => {
  for (const a of answers) {
    assert.ok(a.hi && a.en && a.source, a.id);
    assert.equal(new Set(answers.map((x) => x.id)).size, answers.length);
  }
});

test('questions are addressed to Saathi by name', () => {
  assert.equal(askIntent('Saathi, BP 150 ho to kya karein?'), 'bp 150 ho to kya karein');
  assert.equal(askIntent('साथी आयरन की गोली कब'), 'आयरन की गोली कब');
  assert.equal(askIntent('Rekha Devi, saatvan mahina'), null);
  assert.equal(askIntent('saathi'), null);
});
