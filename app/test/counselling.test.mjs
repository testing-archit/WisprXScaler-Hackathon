import test from 'node:test';
import assert from 'node:assert/strict';
import { counsellingFor, counsellingText, counsellingIds } from '../public/counselling.mjs';
import { counselIntent } from '../public/profile-voice.mjs';

const lmp = '2026-05-01';
const now = new Date(Date.parse(lmp) + 22 * 7 * 86400000);
const visit = (week, extra) => ({
  id: 'w' + week,
  at: new Date(Date.parse(lmp) + week * 7 * 86400000).toISOString(),
  type: 'anc',
  symptoms: [],
  iron: true,
  ...extra,
});

test('advice is chosen from her own findings, most important first', () => {
  assert.deepEqual(counsellingFor([visit(9), visit(20, { systolic: 146, diastolic: 94 })], { lmp }, now), ['bp', 'dangerSigns']);
  assert.deepEqual(counsellingFor([visit(9), visit(20, { hb: 6.5 })], { lmp }, now), ['dangerNow', 'severeAnaemia', 'dangerSigns']);
  assert.deepEqual(counsellingFor([visit(9), visit(20, { hb: 9.8, iron: false })], { lmp }, now), ['anaemia', 'iron', 'dangerSigns']);
  const late = new Date(Date.parse(lmp) + 33 * 7 * 86400000);
  assert.deepEqual(counsellingFor([visit(9), visit(20), visit(30)], { lmp }, late), ['birthPlan', 'dangerSigns']);
  assert.deepEqual(counsellingFor([visit(9)], { lmp }, now), ['ancNext', 'dangerSigns']);
  assert.deepEqual(counsellingFor([{ ...visit(42), type: 'pnc' }], { lmp }, now), ['newborn']);
  assert.deepEqual(counsellingFor([], { lmp }, now), []);
  const many = counsellingFor([visit(9, { iron: false }), visit(20, { systolic: 150, diastolic: 96, hb: 9, iron: false, symptoms: ['swelling'] })], { lmp }, now);
  assert.ok(many.length <= 4);
});

test('every message exists in Hindi and English and is addressed to her', () => {
  for (const id of counsellingIds) {
    assert.match(counsellingText(id, 'hi', 'रेखा'), /^रेखा जी/);
    assert.match(counsellingText(id, 'en', 'Rekha'), /^Rekha,/);
    assert.equal(counsellingText(id, 'ta', 'Rekha'), counsellingText(id, 'en', 'Rekha'));
  }
});

test('spoken requests for advice', () => {
  assert.deepEqual(counselIntent('salaah sunao'), { person: null });
  assert.deepEqual(counselIntent('Rekha ko salaah sunao'), { person: 'home-1' });
  assert.deepEqual(counselIntent('सलाह दो'), { person: null });
  assert.equal(counselIntent('Rekha Devi, BP 140 by 90'), null);
});
