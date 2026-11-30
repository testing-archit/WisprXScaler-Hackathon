import test from 'node:test';
import assert from 'node:assert/strict';
import { spokenNumber, extract } from '../public/extract.mjs';
import { reasons, validate, seedVisits, latestByPerson } from '../public/register.mjs';

const phrases = [
  ['ek sau chalis', 140],
  ['एक सौ चालीस', 140],
  ['ek sau tees', 130],
  ['नब्बे', 90],
  ['nabbe', 90],
  ['saade nau', 9.5],
  ['साढ़े नौ', 9.5],
  ['dedh', 1.5],
  ['ढाई', 2.5],
  ['९.५', 9.5],
  ['one hundred forty', 140],
  ['one hundred and thirty five', 135],
  ['ninety five', 95],
  ['दो सौ', 200],
  ['one hundred', 100],
  ['zero', 0],
  ['seven point five', 7.5],
  ['नौ दशमलव पांच', 9.5],
  ['८०', 80],
  ['pachas', 50],
  ['पचपन', 55],
  ['sixty four', 64],
  ['पैंसठ', 65],
  ['sattar', 70],
  ['पचहत्तर', 75],
  ['assi', 80],
  ['पचासी', 85],
  ['forty two', 42],
  ['वीस', null],
  ['not stated', null],
  ['', null],
  ['one five', null],
  ['nine point', null],
  ['120', 120],
];
for (const [phrase, n] of phrases)
  test('number ' + JSON.stringify(phrase), () => assert.equal(spokenNumber(phrase), n));

test('Hindi, Devanagari digits, English and corrections', () => {
  const hindi = extract(
    'रेखा देवी, सातवां महीना, बीपी एक सौ चालीस बाय नब्बे, पैरों में सूजन, आयरन की गोली नहीं ले रही।',
  );
  assert.deepEqual(hindi, {
    person: 'home-1',
    month: 7,
    systolic: 140,
    diastolic: 90,
    iron: false,
    symptoms: ['swelling'],
  });
  assert.deepEqual(extract('नहीं, बीपी १३०/८०'), { systolic: 130, diastolic: 80 });
  assert.deepEqual(extract('Seven months. No bleeding. Hb six point five.'), {
    month: 7,
    hb: 6.5,
    symptoms: [],
  });
  assert.deepEqual(extract('no swelling', ['swelling', 'vision']), { symptoms: ['vision'] });
  assert.deepEqual(extract('No bleeding or blurred vision'), { symptoms: [] });
  assert.equal(extract('Rekha Devi or Sita Devi').person, undefined);
  assert.deepEqual(extract('Rekha Devi, no measurement taken'), { person: 'home-1' });
  assert.equal(extract('age 17, previous C-section').age, 17);
  assert.deepEqual(extract('age 17, previous C-section').symptoms, ['caesarean']);
});
test('review-only triggers use either BP number and preserve boundary values', () => {
  assert.deepEqual(reasons({ systolic: 139, diastolic: 89, hb: 11 }), []);
  assert.deepEqual(reasons({ systolic: 140, diastolic: 80, hb: 7 }), ['bp', 'lowHb']);
  assert.deepEqual(reasons({ systolic: 120, diastolic: 90, hb: 6.9, symptoms: ['vision'] }), [
    'bp',
    'severeHb',
    'vision',
  ]);
  assert.deepEqual(reasons({ age: 17, symptoms: ['swelling'] }), ['age']);
});
test('incomplete BP, impossible date, unsafe numeric values and empty visits require correction', () => {
  const base = { person: 'home-1', symptoms: [], systolic: 120, diastolic: 80 };
  assert.equal(validate(base), '');
  assert.equal(validate({ ...base, systolic: 400 }), 'systolic');
  assert.equal(validate({ ...base, diastolic: null }), 'systolic');
  assert.equal(validate({ ...base, month: 14 }), 'month');
  assert.equal(validate({ ...base, next: '2026-02-31' }), 'next');
  assert.equal(validate({ ...base, person: 'unregistered' }), 'person');
  assert.equal(validate({ person: 'home-1', symptoms: [] }), 'empty');
});
test('seed has five workers, thirty complete homes, five review entries and no future visit', () => {
  const start = new Date('2026-11-28T00:00:15Z');
  const visits = seedVisits(start);
  assert.equal(visits.length, 30);
  // Three antenatal flags, and two newborns under 2.5 kg in their first week.
  assert.equal(visits.filter((v) => reasons(v).length).length, 5);
  assert.ok(visits.every((v) => !validate(v) && new Date(v.at) <= start));
  const next = { ...visits[0], id: 'new', at: new Date(+start + 1000).toISOString() };
  assert.equal(latestByPerson([...visits, next])[0].id, 'new');
});

test('Gemini suggestions need a matching source span, a supported field and the number inside that span', async () => {
  const { verifySuggestions } = await import('../providers.mjs');
  const quote = 'weighed fifty five kilos';
  const res = verifySuggestions('Rekha ' + quote, [
    { field: 'weight', number: 'fifty five', quote },
    { field: 'hb', number: 'six', quote },
    { field: 'age', number: 'twenty', quote: 'age twenty' },
    { field: 'diagnosis', number: 'five', quote },
  ]);
  assert.deepEqual(res, { weight: { value: 55, quote } });
});

test('Hindi blood tests are not bleeding observations', () => {
  const visit = extract(
    'रेखा देवी, 7वाँ महीना, खून की जांच में हीमोग्लोबिन 6 है, पैरों में सूजन है।',
  );
  assert.deepEqual(visit.symptoms, ['swelling']);
  assert.deepEqual(reasons(visit), ['severeHb']);
  assert.deepEqual(extract('खून आ रहा है').symptoms, ['bleeding']);
});

test('Hindi BP pairs survive dictation, correction and a following observation', () => {
  for (const sentence of [
    'बीपी एक सौ अट्ठाईस बटा चौरासी',
    'रेखा देवी, सात्वा महीना, बीपी एकसो अत्टाइस बटे चाूरासी',
    'रेखा देवी, सात्वा महीना, बीपी एकसो अट्टाइस बटे चाूरासी',
    'BP ek sau atthais by chaurasi',
    'नहीं, एक सौ अट्ठाईस बटे चौरासी',
    'ek sau atthais bata chaurasi',
    'BP one hundred and twenty-eight over eighty-four',
    '128/84',
    'नहीं, १२८/८४',
    'Rekha Devi, BP 128/84 and seven months',
  ]) {
    const visit = extract(sentence);
    assert.deepEqual([visit.systolic, visit.diastolic], [128, 84], sentence);
  }
  assert.equal(spokenNumber('ek sau bayalis'), 142);
  assert.equal(spokenNumber('एक सौ बत्तीस'), 132);
  assert.equal(spokenNumber('बहत्तर'), 72);
  assert.deepEqual(extract('बीपी एक सौ अट्ठाईस बटे अट्ठासी'), { systolic: 128, diastolic: 88 });
  assert.equal(extract('next visit 12/08/2026').systolic, undefined);
  assert.equal(extract('BP 128 over unclear').diastolic, undefined);
});
