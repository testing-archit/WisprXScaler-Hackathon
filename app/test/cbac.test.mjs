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

import { parseScreening, screeningResult, parseNcdEvent, ncdStatus, ncdActions, seedScreening } from '../public/cbac.mjs';
import { ncdRows, ncdHeaders } from '../public/ncd-export.mjs';
import { briefingParts, briefingText } from '../public/briefing.mjs';
import { ask } from '../public/ask.mjs';

test('spoken screening results give BP and sugar, and need the checklist keyword', () => {
  assert.deepEqual(parseScreening('Rekha NCD jaanch, BP ek sau pachaas by chhiyanve, sugar do sau das'), {
    kind: 'screening', systolic: 150, diastolic: 96, sugar: 210, person: 'home-1',
  });
  assert.equal(parseScreening('रेखा एनसीडी जाँच, बीपी एक सौ बीस बटा अस्सी, शुगर एक सौ दस').sugar, 110);
  assert.equal(parseScreening('Rekha CBAC umar paintalis kamar baanve parivar mein sugar'), null, 'family sugar is not a reading');
  assert.equal(parseScreening('Rekha BP 150 by 96'), null, 'a pregnancy visit stays a visit');
});

test('screening thresholds: 140/90 confirm, 180/110 care today, sugar 140 confirm', () => {
  for (const [s, bp] of [[[139, 89], 'normal'], [[140, 80], 'high'], [[130, 90], 'high'], [[180, 100], 'urgent'], [[150, 110], 'urgent']])
    assert.equal(screeningResult({ systolic: s[0], diastolic: s[1] }).bp, bp, s.join('/'));
  assert.equal(screeningResult({ sugar: 139 }).confirm, false);
  assert.equal(screeningResult({ sugar: 140 }).confirm, true);
});

test('sputum and medicine are understood, and iron tablets are not BP medicine', () => {
  assert.deepEqual(parseNcdEvent('Rani ka balgam bhej diya'), { kind: 'sputum', person: 'home-6' });
  assert.deepEqual(parseNcdEvent('Rekha ne sugar ki goli le li'), { kind: 'medicine', condition: 'sugar', person: 'home-1' });
  assert.equal(parseNcdEvent('Kamla ne BP ki dawa li').condition, 'bp');
  assert.equal(parseNcdEvent('Rekha ko 30 iron ki goli di'), null);
  assert.equal(parseNcdEvent('balgam mein khoon'), null);
});

test('the next NCD action follows checklist, sample, screening and medicine', () => {
  const h = { id: 'home-1', age: 45 };
  const at = (d) => new Date(Date.UTC(2026, 10, d, 5)).toISOString();
  const now = new Date(Date.UTC(2026, 10, 30, 6));
  const checklist = { person: 'home-1', at: at(1), age: 45, waist: 92, tobacco: 'daily', alcohol: false, inactive: true, familyHistory: true, signs: ['cough'] };
  const need = (...events) => ncdStatus(events, h, now).need;
  assert.equal(need(), 'cbacDue');
  assert.equal(need(checklist), 'referTb');
  const sputum = { person: 'home-1', kind: 'sputum', at: at(2) };
  assert.equal(need(checklist, sputum), 'screen');
  const high = { person: 'home-1', kind: 'screening', at: at(3), systolic: 150, diastolic: 96, sugar: 100 };
  assert.equal(need(checklist, sputum, high), 'confirmPhc');
  const med = { person: 'home-1', kind: 'medicine', condition: 'bp', at: at(20) };
  assert.equal(need(checklist, sputum, high, med), null);
  assert.equal(ncdStatus([checklist, sputum, high, { ...med, at: at(-15) }], h, now).need, 'refill');
  assert.equal(need(checklist, { ...high, systolic: 190 }), 'urgentBp');
  assert.equal(ncdStatus([{ ...checklist, signs: [], at: '2025-10-01T05:00:00Z' }], h, now).need, 'screen');
  assert.equal(ncdStatus([{ ...checklist, signs: [], waist: 70, tobacco: 'never', inactive: false, familyHistory: false, at: '2025-10-01T05:00:00Z' }], h, now).need, 'cbacDue');
});

test('sputum, medicine and screening entries validate; seeds give each kind of action', () => {
  const base = { id: 'ncd-12345678', person: 'home-1', worker: workers[0], at: '2026-11-30T05:00:00Z', confirmed: true };
  assert.equal(validCbacEvent({ ...base, kind: 'sputum' }, workers, households), true);
  assert.equal(validCbacEvent({ ...base, kind: 'medicine', condition: 'bp' }, workers, households), true);
  assert.equal(validCbacEvent({ ...base, kind: 'medicine', condition: 'thyroid' }, workers, households), false);
  assert.equal(validCbacEvent({ ...base, kind: 'screening', systolic: 150, diastolic: 96 }, workers, households), true);
  assert.equal(validCbacEvent({ ...base, kind: 'screening', systolic: 150 }, workers, households), false);
  assert.equal(validCbacEvent({ ...base, kind: 'screening' }, workers, households), false);
  assert.equal(validCbacEvent({ ...base, kind: 'screening', sugar: 900 }, workers, households), false);
  assert.deepEqual(Object.keys(cleanCbac({ ...base, kind: 'sputum', extra: 1 })).sort(), ['at', 'confirmed', 'id', 'kind', 'person', 'worker']);
  const now = new Date('2026-11-30T06:00:00Z');
  const events = [...seedCbac(households, now), ...seedScreening(households, now)];
  assert.ok(events.every((e) => validCbacEvent(e, workers, households)));
  assert.deepEqual(ncdActions(events, households, now).map((x) => x.st.need), ['referTb', 'refill', 'confirmPhc']);
});

test('the ASHA briefing names NCD actions, and the export has one row per adult', () => {
  const text = briefingText(
    { ...briefingParts([], new Date('2026-11-30T06:00:00Z'), [{ person: 'home-6', need: 'referTb' }]) },
    { name: 'Sunita', lang: 'en', nameOf: (x) => x.person, needName: (n) => n },
  );
  assert.match(text, /1 adults need NCD follow-up: home-6, referTb\./);
  const now = new Date('2026-11-30T06:00:00Z');
  const events = [...seedCbac(households, now), ...seedScreening(households, now)];
  const rows = ncdRows(events, households);
  assert.equal(rows.length, 3);
  assert.ok(rows.every((r) => r.length === ncdHeaders.length));
  assert.ok(rows.some((r) => r[13] === '152/96' && r[17] === 'Confirm at PHC'));
});

test('Ask Saathi answers NCD and TB questions from the checked set', () => {
  for (const [q, id] of [
    ['CBAC kise bharna hai', 'cbacWho'],
    ['namak kitna khana chahiye', 'bpLifestyle'],
    ['sugar ki bimari ke lakshan', 'sugarSigns'],
    ['tambaku kaise chhodna', 'tobaccoQuit'],
    ['do hafte se khansi hai', 'tbSigns'],
    ['BP 150 ho to kya karein', 'bpHigh'],
  ])
    assert.equal(ask(q).best?.id, id, q);
});

import { parseMember, members, adults, findMember } from '../public/cbac.mjs';

test('family members are added by voice with relation, name and age', () => {
  assert.deepEqual(parseMember('Rekha ke pati Ramesh, umar adtalis, jodo'), { kind: 'member', relation: 'husband', name: 'Ramesh', age: 48, person: 'home-1' });
  assert.deepEqual(parseMember('Rekha ki saas Kamla ji, 62 saal, jod do'), { kind: 'member', relation: 'motherInLaw', name: 'Kamla', age: 62, person: 'home-1' });
  assert.equal(parseMember('Rekha ka pati jodo'), null, 'no name, nothing to add');
  assert.equal(parseMember('Rekha ke pati Ramesh 48 saal'), null, 'adding needs “jodo”');
});

test('members become adults with their household, and men use the male waist bands', () => {
  const base = { worker: households[0].worker, at: '2026-11-30T05:00:00Z', confirmed: true };
  const ev = [{ id: 'member-0001', kind: 'member', person: 'home-1', name: 'Ramesh', relation: 'husband', age: 48, ...base }];
  assert.equal(validCbacEvent(ev[0], workers, households), true);
  assert.equal(validCbacEvent({ ...ev[0], relation: 'friend' }, workers, households), false);
  assert.equal(validCbacEvent({ ...ev[0], person: 'mem-member-0001' }, workers, adults(ev, households)), false, 'a member of a member');
  const [ramesh] = members(ev, households);
  assert.deepEqual([ramesh.id, ramesh.sex, ramesh.household, ramesh.village], ['mem-member-0001', 'm', 'home-1', households[0].village]);
  assert.equal(findMember('Ramesh CBAC umar 48', adults(ev, households))?.id, ramesh.id);
  const checklist = { id: 'cbac-ramesh-1', person: ramesh.id, sex: 'm', age: 48, waist: 98, signs: [], ...base };
  assert.equal(validCbacEvent(checklist, workers, adults(ev, households)), true);
  assert.equal(validCbacEvent(checklist, workers, households), false, 'unknown without the member');
  assert.equal(cbacScore(checklist).parts.waist, 1);
  assert.equal(cbacScore({ ...checklist, sex: 'f' }).parts.waist, 2);
  assert.equal(ncdStatus(ev, ramesh).need, 'cbacDue');
});
