import { normalize, spokenNumber } from './i18n/numbers.mjs';
import { findPeople } from './extract.mjs';

// The Community Based Assessment Checklist (CBAC) an ASHA fills for adults
// aged 30 and over under the NCD programme. Part A scores risk of diabetes,
// hypertension and other NCDs; a score above 4 puts the person first in line
// for screening. Part B lists warning signs that need referral whatever the
// score. Scoring is a demo setting from the national CBAC form, to be checked
// by a clinician.
export const RISK_ABOVE = 4;

export const partA = {
  age: (v) => (v == null ? null : v >= 60 ? 3 : v >= 50 ? 2 : v >= 40 ? 1 : 0),
  // Women: up to 80 cm 0, 81–90 cm 1, over 90 cm 2.
  waist: (v) => (v == null ? null : v > 90 ? 2 : v > 80 ? 1 : 0),
  tobacco: (v) => (v == null ? null : { never: 0, sometimes: 1, daily: 2 }[v]),
  alcohol: (v) => (v == null ? null : v ? 1 : 0),
  inactive: (v) => (v == null ? null : v ? 1 : 0),
  familyHistory: (v) => (v == null ? null : v ? 2 : 0),
};

export const signs = ['cough', 'bloodSputum', 'fever', 'weightLoss', 'nightSweats', 'breastLump', 'mouthUlcer', 'bleedingAfterMenopause'];

export function cbacScore(entry) {
  const parts = Object.fromEntries(Object.entries(partA).map(([k, f]) => [k, f(entry[k] ?? null)]));
  const missing = Object.keys(parts).filter((k) => parts[k] == null);
  const score = Object.values(parts).reduce((n, v) => n + (v || 0), 0);
  const found = (entry.signs || []).filter((s) => signs.includes(s));
  const tb = found.some((s) => ['cough', 'bloodSputum', 'fever', 'weightLoss', 'nightSweats'].includes(s));
  return {
    parts,
    score,
    missing,
    atRisk: score > RISK_ABOVE,
    signs: found,
    refer: found.length > 0,
    tb,
  };
}

// Words an ASHA uses for each item, in Hinglish, Hindi and English.
const words = {
  start: ['cbac', 'ncd', 'सीबैक', 'एनसीडी', 'ncd jaanch', 'ncd checklist'],
  age: ['umar', 'umr', 'age', 'उम्र', 'आयु'],
  ageAfter: ['saal', 'sal', 'years', 'year', 'साल', 'वर्ष'],
  waist: ['kamar', 'waist', 'कमर'],
  tobacco: ['tambaku', 'tambakoo', 'tobacco', 'gutkha', 'khaini', 'bidi', 'beedi', 'cigarette', 'smoking', 'तंबाकू', 'तम्बाकू', 'गुटखा', 'खैनी', 'बीड़ी', 'सिगरेट'],
  alcohol: ['sharab', 'daru', 'alcohol', 'शराब', 'दारू'],
  activity: ['kasrat', 'exercise', 'walk', 'chalna', 'chalti', 'yoga', 'कसरत', 'व्यायाम', 'टहलना', 'चलना', 'चलती'],
  family: ['parivar', 'ghar mein', 'family', 'mata', 'pita', 'परिवार', 'घर में', 'माता', 'पिता'],
  familyCondition: ['sugar', 'diabetes', 'bp', 'dil', 'heart', 'शुगर', 'मधुमेह', 'दिल'],
  no: ['nahi', 'nahin', 'no', 'not', 'never', 'kabhi nahi', 'नहीं', 'नही', 'कभी नहीं'],
  daily: ['roz', 'rozana', 'daily', 'har din', 'रोज़', 'रोज', 'रोजाना', 'हर दिन'],
  sometimes: ['kabhi kabhi', 'sometimes', 'pehle', 'chhod di', 'chhod diya', 'कभी कभी', 'पहले', 'छोड़ दी', 'छोड़ दिया'],
};
const signWords = {
  cough: ['khansi', 'khaansi', 'cough', 'खांसी', 'खाँसी'],
  bloodSputum: ['balgam mein khoon', 'khoon wali khansi', 'blood in sputum', 'बलगम में खून'],
  fever: ['bukhar', 'fever', 'बुखार'],
  weightLoss: ['wazan kam', 'vajan kam', 'weight loss', 'वज़न कम', 'वजन कम'],
  nightSweats: ['raat ko pasina', 'night sweats', 'रात को पसीना'],
  breastLump: ['stan mein gaanth', 'breast lump', 'gaanth', 'स्तन में गांठ', 'गांठ'],
  mouthUlcer: ['muh mein chhala', 'munh mein chhale', 'mouth ulcer', 'मुंह में छाला', 'मुँह में छाले'],
  bleedingAfterMenopause: ['mahavari band hone ke baad khoon', 'bleeding after menopause', 'माहवारी बंद होने के बाद खून'],
};

const pad = (s) => ' ' + s + ' ';
const norm = (list) => list.map((w) => normalize(w));
const hasAny = (text, list) => norm(list).some((w) => pad(text).includes(pad(w)));

// The clause around a keyword: from the keyword to the next comma-like break.
function clauses(input) {
  return String(input)
    .split(/[,،;।\n]|\s(?:aur|and|और)\s/u)
    .map((c) => normalize(c))
    .filter(Boolean);
}

// The first number spoken right after (or, for "45 saal", before) a keyword.
function numberNear(clause, after, before = []) {
  const tokens = clause.split(' ');
  const read = (from, step) => {
    for (const len of [3, 2, 1]) {
      const span = step > 0 ? tokens.slice(from, from + len) : tokens.slice(Math.max(0, from - len + 1), from + 1);
      if (span.length !== len) continue;
      const n = spokenNumber(span.join(' '), 'hi');
      if (n != null && Number.isFinite(n)) return n;
    }
    return null;
  };
  for (let i = 0; i < tokens.length; i++) {
    if (norm(after).includes(tokens[i])) {
      const n = read(i + 1, 1);
      if (n != null) return n;
    }
    if (norm(before).includes(tokens[i])) {
      const n = read(i - 1, -1);
      if (n != null) return n;
    }
  }
  return null;
}

export const cbacIntent = (input) => hasAny(normalize(input), words.start);

// "Kamla CBAC, umar paintalis, kamar baanve, roz tambaku, sharab nahi,
// kasrat nahi, parivar mein sugar, do hafte se khansi."
export function parseCbac(input) {
  const entry = { age: null, waist: null, tobacco: null, alcohol: null, inactive: null, familyHistory: null, signs: [] };
  for (const c of clauses(input)) {
    const age = numberNear(c, words.age, words.ageAfter);
    if (age != null && age >= 18 && age <= 110) entry.age = age;
    if (hasAny(c, words.waist)) {
      const waist = numberNear(c, words.waist);
      if (waist != null && waist >= 40 && waist <= 200) entry.waist = waist;
    }
    if (hasAny(c, words.tobacco))
      entry.tobacco = hasAny(c, words.sometimes) ? 'sometimes' : hasAny(c, words.no) ? 'never' : 'daily';
    if (hasAny(c, words.alcohol)) entry.alcohol = !hasAny(c, words.no);
    if (hasAny(c, words.activity)) entry.inactive = hasAny(c, words.no);
    if (hasAny(c, words.family) || (hasAny(c, words.familyCondition) && !hasAny(c, words.age)))
      if (hasAny(c, words.familyCondition) || hasAny(c, words.no)) entry.familyHistory = !hasAny(c, words.no);
    for (const [sign, list] of Object.entries(signWords))
      if (hasAny(c, list) && !hasAny(c, words.no) && !entry.signs.includes(sign)) entry.signs.push(sign);
  }
  // "Balgam mein khoon" also says cough.
  if (entry.signs.includes('bloodSputum') && !entry.signs.includes('cough')) entry.signs.unshift('cough');
  const people = findPeople(input);
  return { ...entry, person: people.length === 1 ? people[0].id : null };
}

export function validCbacEvent(e, workers, households) {
  const num = (v, lo, hi) => v == null || (Number.isFinite(v) && v >= lo && v <= hi);
  return (
    e &&
    typeof e.id === 'string' &&
    /^[a-z0-9-]{8,64}$/i.test(e.id) &&
    e.confirmed === true &&
    workers.includes(e.worker) &&
    households.some((h) => h.id === e.person) &&
    Number.isFinite(Date.parse(e.at)) &&
    num(e.age, 18, 110) &&
    num(e.waist, 40, 200) &&
    (e.tobacco == null || ['never', 'sometimes', 'daily'].includes(e.tobacco)) &&
    ['alcohol', 'inactive', 'familyHistory'].every((k) => e[k] == null || typeof e[k] === 'boolean') &&
    Array.isArray(e.signs) &&
    e.signs.every((s) => signs.includes(s))
  );
}

export const cleanCbac = (e) => ({
  id: e.id,
  person: e.person,
  worker: e.worker,
  at: new Date(e.at).toISOString(),
  age: e.age ?? null,
  waist: e.waist ?? null,
  tobacco: e.tobacco ?? null,
  alcohol: e.alcohol ?? null,
  inactive: e.inactive ?? null,
  familyHistory: e.familyHistory ?? null,
  signs: [...new Set(e.signs)],
  confirmed: true,
});

export const latestCbac = (events, personId) =>
  events.filter((e) => e.person === personId).sort((a, b) => a.at.localeCompare(b.at)).at(-1) || null;

// Fictional checklists for the older practice women: one at risk, one with a
// TB cough to refer, one low risk.
export function seedCbac(households, now = new Date()) {
  const older = households.filter((h) => !h.legacy && (h.age ?? 0) >= 30);
  const at = (daysAgo) => new Date(now.getTime() - daysAgo * 86400000).toISOString();
  const rows = [
    { age: 34, waist: 94, tobacco: 'daily', alcohol: false, inactive: true, familyHistory: true, signs: [] },
    { age: 32, waist: 78, tobacco: 'never', alcohol: false, inactive: false, familyHistory: false, signs: ['cough', 'fever'] },
    { age: 31, waist: 76, tobacco: 'never', alcohol: false, inactive: false, familyHistory: false, signs: [] },
  ];
  return older.slice(0, rows.length).map((h, i) => ({
    id: 'seed-cbac-' + h.id,
    person: h.id,
    worker: h.worker,
    at: at(3 + i * 4),
    ...rows[i],
    age: h.age,
    confirmed: true,
  }));
}
