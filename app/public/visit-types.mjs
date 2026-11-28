import { languagePack } from './i18n/catalog.mjs';
import { normalize, alternatives, numberProfile, spokenNumber } from './i18n/numbers.mjs';
export const typeFields = {
  anc: ['td', 'ultrasound', 'calcium', 'motherTemperature', 'deliveryEscort'],
  pnc: [
    'babyWeight',
    'babyTemperature',
    'breaths',
    'notFeeding',
    'feedingProblem',
    'cord',
    'jaundice',
    'fastBreathing',
    'motherTemperature',
    'deliveryEscort',
  ],
  immunisation: ['doseName', 'doseStatus'],
};
export const numericExtra = {
  babyWeight: [0.1, 12],
  babyTemperature: [25, 45],
  motherTemperature: [25, 45],
  breaths: [1, 150],
};
export const doses = [
  'BCG',
  'OPV 0',
  'Hep B birth',
  'OPV 1',
  'Pentavalent 1',
  'RVV 1',
  'fIPV 1',
  'PCV 1',
  'OPV 2',
  'Pentavalent 2',
  'RVV 2',
  'OPV 3',
  'Pentavalent 3',
  'RVV 3',
  'fIPV 2',
  'PCV 2',
  'MR 1',
  'PCV booster',
  'fIPV 3',
  'JE 1',
  'MR 2',
  'JE 2',
  'DPT booster 1',
  'OPV booster',
  'DPT booster 2',
  'Td',
];
export function validateExtra(v) {
  if (v.type == null && v.extra == null) return '';
  if (
    !Object.hasOwn(typeFields, v.type) ||
    !v.extra ||
    typeof v.extra !== 'object' ||
    Array.isArray(v.extra)
  )
    return 'type';
  for (const [key, val] of Object.entries(v.extra)) {
    if (!typeFields[v.type].includes(key)) return 'type';
    if (key in numericExtra) {
      const [lo, hi] = numericExtra[key];
      if (!Number.isFinite(val) || val < lo || val > hi) return key;
    } else if (key === 'doseName') {
      if (!doses.includes(val)) return key;
    } else if (key === 'doseStatus') {
      if (!['given', 'pendingDose'].includes(val)) return key;
    } else if (typeof val !== 'boolean') return key;
  }
  if (v.type === 'immunisation' && (!v.extra.doseName || !v.extra.doseStatus)) return 'doseName';
  return '';
}
export function extractType(input, code, currentType = 'anc') {
  const text = normalize(input),
    pack = languagePack(code);
  const matches = (...words) =>
    new RegExp('(?:^| )(?:' + alternatives(...words) + ')(?= |$)', 'u').test(text);
  let type = currentType;
  if (
    matches('pnc|hbnc|newborn|baby|नवजात|बच्चे का वजन', pack.ui.pnc, pack.ui.baby, pack.ui.newborn)
  )
    type = 'pnc';
  if (
    matches('immunisation|immunization|vaccination|टीकाकरण', pack.ui.immunisation) ||
    doses.some((d) => matches(d))
  )
    type = 'immunisation';
  if (matches('anc', pack.ui.anc)) type = 'anc';
  const extra = {},
    num = numberProfile(code).number;
  const values = (pattern) => {
    const match = text.match(new RegExp('(?:^| )' + pattern + '(?= |$)', 'u'));
    return match?.slice(1).map((w) => spokenNumber(w, code));
  };
  if (type === 'pnc') {
    const kg = alternatives(pack.fields.kg, 'kg|kilo|kilos|किलो'),
      grams = alternatives(pack.ui.grams, 'g|grams|gram|ग्राम');
    const weight =
      values(num + ' (?:' + kg + ') ' + num + ' (?:' + grams + ')') ||
      values(num + ' (?:' + kg + ')') ||
      values('(?:baby weight|' + alternatives(pack.ui.babyWeight) + ') ' + num);
    if (
      weight &&
      weight[0] != null &&
      (weight.length === 1 || (weight[1] != null && weight[1] < 1000))
    )
      extra.babyWeight = Math.round((weight[0] + (weight[1] || 0) / 1000) * 1000) / 1000;
  }
  for (const [key, words] of Object.entries({
    babyTemperature: 'baby temperature|newborn temperature',
    motherTemperature: 'mother temperature|maternal temperature',
    breaths: 'breaths per minute|respiratory rate',
  })) {
    if (!typeFields[type].includes(key)) continue;
    const m = values('(?:' + alternatives(words, pack.ui[key]) + ') ' + num);
    if (m?.[0] != null) extra[key] = m[0];
  }
  for (const key of typeFields[type].filter((k) => !(k in numericExtra) && !k.startsWith('dose'))) {
    const plain = {
      td: 'td injection|tt injection',
      ultrasound: 'ultrasound',
      calcium: 'calcium tablets',
      deliveryEscort: 'delivery escort',
      notFeeding: 'not feeding|baby not feeding',
      jaundice: 'jaundice',
      fastBreathing: 'fast breathing',
      cord: 'cord concern',
      feedingProblem: 'breastfeeding problems',
    };
    const phrase = alternatives(pack.ui[key], plain[key]);
    const mention = text.match(new RegExp('(?:^| )(' + phrase + ')(?= |$)', 'u'));
    if (!mention) continue;
    const before = text.slice(0, mention.index).trim(),
      after = text.slice(mention.index + mention[0].length).trim();
    if (
      /(?:no|without|not)$/.test(before) ||
      new RegExp(
        '^(?:' + alternatives(pack.fields.negative, 'no|not done|not given') + ')(?= |$)',
      ).test(after)
    )
      extra[key] = false;
    else if (['td', 'ultrasound', 'calcium', 'deliveryEscort'].includes(key)) {
      if (
        new RegExp(
          '(?:^| )(?:' +
            alternatives(pack.ui.given, 'done|given|taking|completed|दिया|हुआ|लगाया|कराया') +
            ')(?= |$)',
        ).test(after)
      )
        extra[key] = true;
    } else extra[key] = true;
  }
  if (type === 'immunisation') {
    const dose = doses.find((d) => matches(d));
    if (dose) extra.doseName = dose;
    if (matches('pending|due', pack.ui.pendingDose)) extra.doseStatus = 'pendingDose';
    else if (matches('given', pack.ui.given)) extra.doseStatus = 'given';
  }
  return { type, extra };
}
