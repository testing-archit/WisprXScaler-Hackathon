import test from 'node:test';
import assert from 'node:assert/strict';
import { choices, languages, languagePack } from '../public/i18n/catalog.mjs';
import { spokenNumber, extract } from '../public/extract.mjs';
import { commandFor } from '../public/voice/commands.mjs';
for (const [code, pack] of languages) {
  test(code + ' pack has localized prompts, readback placeholders and commands', () => {
    for (const [key, value] of Object.entries(languages.get('en').ui)) {
      assert.equal(typeof pack.ui[key], 'string', key);
      assert.deepEqual(
        pack.ui[key].match(/\{\w+\}/g)?.sort(),
        value.match(/\{\w+\}/g)?.sort(),
        key,
      );
    }
    assert.equal(pack.numbers.length, 101);
    assert.equal(commandFor(pack.commands.yes.split('|')[0], code), 'yes');
  });
  for (let i = 0; i <= 100; i++)
    test(code + ' spoken ' + i, () => {
      const primary = pack.numbers[i].split('|')[0];
      assert.ok(primary);
      assert.equal(spokenNumber(primary, code), i, primary);
      const native = String(i).replace(/\d/g, (digit) => pack.digits[Number(digit)]);
      assert.equal(spokenNumber(native, code), i);
    });
  test(code + ' code-mixed visit', () => {
    const visit = extract('Rekha Devi, BP one forty by ninety, Hb 9.5', [], code);
    assert.deepEqual(visit, { person: 'home-1', systolic: 140, diastolic: 90, hb: 9.5 });
  });
}
const cases = [
  ['hi', 'BP ek sau atthais by chaurasi, Hb nau point paanch'],
  ['en', 'BP one hundred twenty-eight by eighty-four, Hb nine point five'],
  ['ta', 'ஏழாவது மாதம் BP நூற்று இருபத்தெட்டு பை எண்பத்துநான்கு, Hb ௯.௫'],
  ['te', 'ఏడవ నెల BP ౧౨౮/౮౪ Hb ౯.౫'],
  ['bn', 'রক্তচাপ একশো আঠাশ বাই চুরাশি, Hb ৯.৫'],
  ['pa', 'BP ੧੨੮/੮੪ Hb ੯.੫'],
  ['gu', 'BP ૧૨૮/૮૪ Hb ૯.૫'],
  ['ml', 'BP ൧൨൮/൮൪ Hb ൯.൫'],
  ['kn', 'BP ೧೨೮ ಬೈ ೮೪ Hb ೯.೫'],
  ['od', 'BP ୧୨୮/୮୪ Hb ୯.୫'],
  ['mr', 'BP १२८/८४ Hb ९.५'],
];
for (const [code, text] of cases)
  test(code + ' 128/84 and Hb 9.5', () => {
    const result = extract(text, [], code);
    assert.deepEqual([result.systolic, result.diastolic, result.hb], [128, 84, 9.5]);
    if (['te', 'ta'].includes(code)) assert.equal(result.month, 7);
  });
test('dialect aliases, fractions and Odia codes', () => {
  assert.equal(choices.get('bho').speechCode, 'hi-IN');
  assert.equal(languagePack('or'), languagePack('od'));
  assert.equal(extract('goli nahin khaat bani', [], 'bho').iron, false);
  assert.equal(spokenNumber('sawa nau'), 9.25);
  assert.equal(spokenNumber('paune nau'), 8.75);
});
