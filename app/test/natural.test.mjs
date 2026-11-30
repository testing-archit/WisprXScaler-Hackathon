import test from 'node:test';
import assert from 'node:assert/strict';
import { naturalSentence, naturalConfirm, speakable } from '../public/voice/natural.mjs';
import { fieldSentences } from '../public/voice/readback.mjs';

const v = { person: 'home-1', systolic: 140, diastolic: 90, month: 7, hb: 9.5, weight: 55, iron: false, symptoms: ['swelling'] };
const names = { person: 'Rekha Devi', symptoms: 'swelling' };

test('read-back is spoken in full sentences with what the number means', () => {
  assert.equal(naturalSentence('bp', v, 'hi', names), 'बीपी 140 बाय 90 है, जो ज़्यादा है।');
  assert.equal(naturalSentence('bp', { systolic: 118, diastolic: 76 }, 'en', names), 'BP is 118 by 76, which is normal.');
  assert.equal(naturalSentence('month', v, 'hi', names), 'सातवाँ महीना चल रहा है।');
  assert.equal(naturalSentence('month', { month: 3 }, 'en', names), 'She is in her 3rd month.');
  assert.equal(naturalSentence('hb', { hb: 6.5 }, 'en', names), 'Haemoglobin is 6.5, which is very low.');
  assert.equal(naturalSentence('hb', { hb: 12 }, 'hi', names), 'हीमोग्लोबिन 12 है।');
  assert.equal(naturalSentence('iron', v, 'en', names), 'She is not taking her iron tablets.');
  assert.equal(naturalSentence('bp', v, 'ta', names), null);
  assert.match(naturalConfirm('hi'), /^क्या सब सही है\?/);
  assert.equal(naturalConfirm('ta'), null);
  const en = fieldSentences(v, 'en', names).map((f) => f.text);
  assert.equal(en[0], "Here is Rekha Devi's visit.");
  assert.ok(en.includes('Her weight is 55 kilos.'));
});

test('symbols and short forms are spoken as words', () => {
  assert.equal(speakable('BP 140/90 · Hb 9.5 g/dL', 'en'), 'BP 140 by 90, haemoglobin 9.5 grams');
  assert.equal(speakable('BP 140/90 · Hb 9.5', 'hi'), 'BP 140 बाय 90, हीमोग्लोबिन 9.5');
  assert.equal(speakable('ANC 2 missed → ANM', 'en'), 'antenatal check 2 missed, then A N M');
  assert.equal(speakable('Weight 55 kg', 'hi'), 'Weight 55 किलो');
});
