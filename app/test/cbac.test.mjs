import test from 'node:test';
import assert from 'node:assert/strict';
import { cbacScore, parseCbac, cbacIntent, validCbacEvent, cleanCbac, seedCbac, latestCbac } from '../public/cbac.mjs';
import { households, workers } from '../public/register.mjs';

test('CBAC part A scores each item at the form boundaries', () => {
  const s = (e) => cbacScore({ age: 30, waist: 80, tobacco: 'never', alcohol: false, inactive: false, familyHistory: false, signs: [], ...e });
  assert.equal(s({}).score, 0);
  for (const [age, n] of [[39, 0], [40, 1], [49, 1], [50, 2], [59, 2], [60, 3]]) assert.equal(s({ age }).parts.age, n, 'age ' + age);
  for (const [waist, n] of [[80, 0], [81, 1], [90, 1], [91, 2]]) assert.equal(s({ waist }).parts.waist, n, 'waist ' + waist);
  assert.equal(s({ tobacco: 'sometimes' }).parts.tobacco, 1);
  assert.equal(s({ tobacco: 'daily' }).parts.tobacco, 2);
  assert.equal(s({ familyHistory: true }).parts.familyHistory, 2);
  assert.equal(s({ age: 60, inactive: true }).atRisk, false, 'score 4 is not above 4');
  assert.equal(s({ age: 60, inactive: true, alcohol: true }).atRisk, true, 'score 5 is above 4');
});

test('CBAC part B signs refer whatever the score, and TB signs say so', () => {
  const r = cbacScore({ age: 30, signs: ['cough', 'fever'] });
  assert.equal(r.refer, true);
  assert.equal(r.tb, true);
  assert.equal(cbacScore({ signs: ['breastLump'] }).tb, false);
  assert.equal(cbacScore({ signs: ['breastLump'] }).refer, true);
  assert.deepEqual(cbacScore({}).missing, ['age', 'waist', 'tobacco', 'alcohol', 'inactive', 'familyHistory']);
});

test('a spoken checklist in Hinglish fills every item', () => {
  const words = 'Rekha CBAC, umar paintalis, kamar baanve, roz tambaku, sharab nahi, kasrat nahi, parivar mein sugar, do hafte se khansi';
  assert.equal(cbacIntent(words), true);
  const p = parseCbac(words);
  assert.deepEqual(
    { age: p.age, waist: p.waist, tobacco: p.tobacco, alcohol: p.alcohol, inactive: p.inactive, familyHistory: p.familyHistory, signs: p.signs },
    { age: 45, waist: 92, tobacco: 'daily', alcohol: false, inactive: true, familyHistory: true, signs: ['cough'] },
  );
  assert.equal(p.person, 'home-1');
  assert.equal(cbacScore(p).score, 8);
});

test('negatives, past use and Hindi script are understood', () => {
  const a = parseCbac('NCD jaanch: 52 saal, kamar 85, tambaku nahi, sharab roz, roz chalti hai, ghar mein koi BP nahi');
  assert.deepEqual([a.age, a.waist, a.tobacco, a.alcohol, a.inactive, a.familyHistory], [52, 85, 'never', true, false, false]);
  const b = parseCbac('सीबैक, उम्र पचपन, कमर अस्सी, तंबाकू कभी कभी, बलगम में खून');
  assert.deepEqual([b.age, b.waist, b.tobacco], [55, 80, 'sometimes']);
  assert.deepEqual(b.signs, ['cough', 'bloodSputum']);
  assert.equal(b.alcohol, null, 'what was not said stays empty');
  assert.equal(cbacIntent('Rekha Devi, saatvan mahina, BP 140 by 90'), false);
});

test('CBAC entries are validated and cleaned for storage', () => {
  const ok = { id: 'cbac-12345678', person: 'home-1', worker: workers[0], at: '2026-11-30T05:00:00Z', confirmed: true, age: 45, waist: 92, tobacco: 'daily', alcohol: false, inactive: true, familyHistory: true, signs: ['cough'] };
  assert.equal(validCbacEvent(ok, workers, households), true);
  for (const bad of [{ confirmed: false }, { age: 12 }, { waist: 400 }, { tobacco: 'often' }, { alcohol: 'yes' }, { signs: ['rash'] }, { person: 'nobody' }, { worker: 'x' }])
    assert.equal(validCbacEvent({ ...ok, ...bad }, workers, households), false, JSON.stringify(bad));
  assert.deepEqual(Object.keys(cleanCbac({ ...ok, extra: 1 })).includes('extra'), false);
});

test('seeded checklists cover at-risk, TB referral and low risk', () => {
  const rows = seedCbac(households, new Date('2026-11-30T06:00:00Z'));
  assert.equal(rows.length, 3);
  const results = rows.map(cbacScore);
  assert.equal(results[0].atRisk, true);
  assert.equal(results[1].tb, true);
  assert.equal(results[2].atRisk || results[2].refer, false);
  assert.ok(rows.every((r) => validCbacEvent(r, workers, households)));
  assert.equal(latestCbac(rows, rows[0].person).id, rows[0].id);
});
