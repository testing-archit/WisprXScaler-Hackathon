import { normalize, spokenNumber } from './i18n/numbers.mjs';
import { findPeople, extract } from './extract.mjs';

// The Community Based Assessment Checklist (CBAC) an ASHA fills for adults
// aged 30 and over under the NCD programme. Part A scores risk of diabetes,
// hypertension and other NCDs; a score above 4 puts the person first in line
// for screening. Part B lists warning signs that need referral whatever the
// score. Scoring is a demo setting from the national CBAC form, to be checked
// by a clinician.
export const RISK_ABOVE = 4;

export const partA = {
  age: (v) => (v == null ? null : v >= 60 ? 3 : v >= 50 ? 2 : v >= 40 ? 1 : 0),
  // Women: up to 80 cm 0, 81–90 cm 1, over 90 cm 2. Men: 90, 91–100, over 100.
  waist: (v, sex) => (v == null ? null : sex === 'm' ? (v > 100 ? 2 : v > 90 ? 1 : 0) : v > 90 ? 2 : v > 80 ? 1 : 0),
  tobacco: (v) => (v == null ? null : { never: 0, sometimes: 1, daily: 2 }[v]),
  alcohol: (v) => (v == null ? null : v ? 1 : 0),
  inactive: (v) => (v == null ? null : v ? 1 : 0),
  familyHistory: (v) => (v == null ? null : v ? 2 : 0),
};

export const signs = ['cough', 'bloodSputum', 'fever', 'weightLoss', 'nightSweats', 'breathless', 'familyTb', 'pastTb', 'breastLump', 'mouthUlcer', 'bleedingAfterMenopause'];

export function cbacScore(entry) {
  const parts = Object.fromEntries(Object.entries(partA).map(([k, f]) => [k, f(entry[k] ?? null, entry.sex)]));
  const missing = Object.keys(parts).filter((k) => parts[k] == null);
  const score = Object.values(parts).reduce((n, v) => n + (v || 0), 0);
  const found = (entry.signs || []).filter((s) => signs.includes(s));
  const tb = found.some((s) => ['cough', 'bloodSputum', 'fever', 'weightLoss', 'nightSweats'].includes(s));
  const tracing = found.includes('familyTb');
  return {
    parts,
    score,
    missing,
    atRisk: score > RISK_ABOVE,
    signs: found,
    refer: found.length > 0,
    tb,
    tracing,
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
  breathless: ['saans phoolna', 'saans phoolti', 'saans ki takleef', 'breathless', 'shortness of breath', 'सांस फूलना', 'साँस फूलती'],
  familyTb: ['ghar mein tb', 'parivar mein tb', 'family mein tb', 'family tb', 'घर में टीबी', 'परिवार में टीबी'],
  pastTb: ['pehle tb', 'pehle tb tha', 'past tb', 'tb ka ilaaj', 'पहले टीबी', 'टीबी का इलाज'],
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
    if (!hasAny(c, ['tb', 'टीबी']) && (hasAny(c, words.family) || (hasAny(c, words.familyCondition) && !hasAny(c, words.age))))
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
  const base =
    e &&
    typeof e.id === 'string' &&
    /^[a-z0-9-]{8,64}$/i.test(e.id) &&
    e.confirmed === true &&
    workers.includes(e.worker) &&
    households.some((h) => h.id === e.person) &&
    Number.isFinite(Date.parse(e.at));
  if (e?.kind === 'member')
    return !!(
      base &&
      !String(e.person).startsWith('mem-') &&
      typeof e.name === 'string' &&
      e.name.trim().length > 0 &&
      e.name.length <= 60 &&
      Object.hasOwn(relations, e.relation) &&
      (e.age == null || (Number.isInteger(e.age) && e.age >= 18 && e.age <= 110))
    );
  if (e?.kind === 'sputum') return !!base;
  if (e?.kind === 'medicine') return !!(base && ['bp', 'sugar'].includes(e.condition));
  if (e?.kind === 'screening')
    return !!(
      base &&
      num(e.systolic, 60, 260) &&
      num(e.diastolic, 30, 160) &&
      (e.systolic == null) === (e.diastolic == null) &&
      num(e.sugar, 20, 600) &&
      (e.systolic != null || e.sugar != null)
    );
  return (
    e?.kind == null &&
    (e.sex == null || ['m', 'f'].includes(e.sex)) &&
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

export const cleanCbac = (e) =>
  e.kind === 'member'
    ? {
        id: e.id,
        kind: 'member',
        person: e.person,
        worker: e.worker,
        at: new Date(e.at).toISOString(),
        name: e.name.trim(),
        relation: e.relation,
        age: e.age ?? null,
        confirmed: true,
      }
    : e.kind === 'sputum' || e.kind === 'medicine'
    ? {
        id: e.id,
        kind: e.kind,
        person: e.person,
        worker: e.worker,
        at: new Date(e.at).toISOString(),
        ...(e.kind === 'medicine' ? { condition: e.condition } : {}),
        confirmed: true,
      }
    : e.kind === 'screening'
    ? {
        id: e.id,
        kind: 'screening',
        person: e.person,
        worker: e.worker,
        at: new Date(e.at).toISOString(),
        systolic: e.systolic ?? null,
        diastolic: e.diastolic ?? null,
        sugar: e.sugar ?? null,
        confirmed: true,
      }
    : cleanChecklist(e);
const cleanChecklist = (e) => ({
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
  ...(e.sex ? { sex: e.sex } : {}),
  signs: [...new Set(e.signs)],
  confirmed: true,
});

const latest = (events, personId, kind) =>
  events
    .filter((e) => e.person === personId && (kind === 'checklist' ? e.kind == null : e.kind === kind))
    .sort((a, b) => a.at.localeCompare(b.at))
    .at(-1) || null;
export const latestCbac = (events, personId) => latest(events, personId, 'checklist');
export const latestScreening = (events, personId) => latest(events, personId, 'screening');
export const latestOf = latest;

const sputumWords = ['balgam', 'sputum', 'बलगम'];
const sentWords = ['bhej diya', 'bhej di', 'bheja', 'sent', 'de diya', 'jama', 'भेज दिया', 'भेज दी', 'भेजा', 'जमा'];
const medWords = ['dawa', 'dawai', 'goli', 'medicine', 'tablet', 'दवा', 'दवाई', 'गोली'];
const tookWords = ['li', 'le li', 'le rahi', 'kha li', 'kha rahi', 'mil gayi', 'took', 'taken', 'taking', 'ली', 'ले ली', 'ले रही', 'खा ली', 'खा रही', 'मिल गई'];
const bpWords = ['bp', 'blood pressure', 'बीपी'];

// "Rani ka balgam bhej diya": a sputum sample sent for a TB test.
// "Kamla ne BP ki dawa li": this month's BP or sugar medicine taken.
export function parseNcdEvent(input) {
  const text = normalize(input);
  const people = findPeople(input);
  const who = people.length === 1 ? people[0].id : null;
  if (hasAny(text, sputumWords) && hasAny(text, sentWords) && !hasAny(text, ['khoon', 'खून'])) return { kind: 'sputum', person: who };
  if (hasAny(text, medWords) && hasAny(text, tookWords) && !hasAny(text, ['iron', 'आयरन', 'calcium', 'कैल्शियम'])) {
    const condition = hasAny(text, sugarWords) ? 'sugar' : hasAny(text, bpWords) ? 'bp' : null;
    if (condition) return { kind: 'medicine', condition, person: who };
  }
  return null;
}

// Screening results at the sub-centre or by the ASHA's own machine: a BP of
// 140/90 or more, or a random blood sugar of 140 mg/dL or more, needs
// confirmation at the PHC; 180/110 or more needs care today. Demo thresholds
// from the national NCD screening guidance, to be checked by a clinician.
export function screeningResult(s) {
  if (!s) return null;
  const bp =
    s.systolic == null ? null : s.systolic >= 180 || s.diastolic >= 110 ? 'urgent' : s.systolic >= 140 || s.diastolic >= 90 ? 'high' : 'normal';
  const sugar = s.sugar == null ? null : s.sugar >= 140 ? 'high' : 'normal';
  return { bp, sugar, urgent: bp === 'urgent', confirm: bp === 'high' || sugar === 'high' };
}

const sugarWords = ['sugar', 'shugar', 'glucose', 'rbs', 'शुगर', 'शक्कर', 'ग्लूकोज़', 'ग्लूकोज'];
const familyCue = ['parivar', 'ghar mein', 'family', 'mata', 'pita', 'परिवार', 'घर में', 'माता', 'पिता'];

// "Rekha NCD jaanch, BP ek sau pachaas by chhiyanve, sugar do sau das".
// Only a sentence that names the checklist and carries a BP pair or a sugar
// number is a screening result.
export function parseScreening(input) {
  if (!cbacIntent(input)) return null;
  const found = extract(input, [], 'hi');
  let sugar = null;
  for (const c of clauses(input)) {
    if (hasAny(c, familyCue)) continue;
    const n = numberNear(c, sugarWords);
    if (n != null && n >= 20 && n <= 600) sugar = n;
  }
  const systolic = found.systolic ?? null;
  const diastolic = systolic == null ? null : found.diastolic ?? null;
  if (systolic == null && sugar == null) return null;
  if (systolic != null && diastolic == null) return null;
  const people = findPeople(input);
  return { kind: 'screening', systolic, diastolic, sugar, person: people.length === 1 ? people[0].id : null };
}

const YEAR = 365 * 86400000;
export const needOrder = ['urgentBp', 'referTb', 'refill', 'confirmPhc', 'screen', 'cbacDue'];

// What this adult needs next: care today for a very high BP, a TB test, a
// PHC confirmation of a high reading, screening after a risky checklist, or
// a checklist (none yet, or over a year old) once she is 30.
export function ncdStatus(events, household, now = new Date()) {
  const checklist = latestCbac(events, household.id);
  const screening = latestScreening(events, household.id);
  const score = checklist ? cbacScore(checklist) : null;
  const result = screeningResult(screening);
  const screenedAfter = screening && (!checklist || screening.at >= checklist.at);
  const sputum = latest(events, household.id, 'sputum');
  const sputumSent = !!(sputum && checklist && sputum.at >= checklist.at);
  const medicine = ['bp', 'sugar']
    .map((condition) => events.filter((e) => e.person === household.id && e.kind === 'medicine' && e.condition === condition).sort((a, b) => a.at.localeCompare(b.at)).at(-1))
    .filter(Boolean);
  const refillLate = medicine.filter((m) => now - Date.parse(m.at) > 30 * 86400000).map((m) => m.condition);
  let need = null;
  if (result?.urgent) need = 'urgentBp';
  else if (score?.tb && !sputumSent) need = 'referTb';
  else if (refillLate.length) need = 'refill';
  else if (result?.confirm && !medicine.length) need = 'confirmPhc';
  else if (score && (score.atRisk || score.refer) && !screenedAfter) need = 'screen';
  else if ((household.age ?? checklist?.age ?? 0) >= 30 && (!checklist || now - Date.parse(checklist.at) > YEAR)) need = 'cbacDue';
  return { checklist, screening, score, result, sputumSent, medicine, refillLate, need };
}

// The adults who need action, most pressing first. A due checklist alone is
// routine work and is left to the register.
export function ncdActions(events, households, now = new Date()) {
  const ids = new Set(events.map((e) => e.person));
  return households
    .filter((h) => ids.has(h.id))
    .map((h) => ({ h, st: ncdStatus(events, h, now) }))
    .filter(({ st }) => st.need && st.need !== 'cbacDue')
    .sort((a, b) => needOrder.indexOf(a.st.need) - needOrder.indexOf(b.st.need));
}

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

// A sub-centre screening for the first seeded woman: BP high, sugar normal.
export function seedScreening(households, now = new Date()) {
  const first = seedCbac(households, now)[0];
  if (!first) return [];
  return [
    {
      id: 'seed-ncd-' + first.person,
      kind: 'screening',
      person: first.person,
      worker: first.worker,
      at: new Date(now.getTime() - 86400000).toISOString(),
      systolic: 152,
      diastolic: 96,
      sugar: 118,
      confirmed: true,
    },
    ...seedCbac(households, now)
      .slice(2, 3)
      .map((e) => ({
        id: 'seed-med-' + e.person,
        kind: 'medicine',
        condition: 'bp',
        person: e.person,
        worker: e.worker,
        at: new Date(now.getTime() - 40 * 86400000).toISOString(),
        confirmed: true,
      })),
  ];
}

// Other adults in a woman's household, added by voice so that everyone aged
// 30 and over gets a checklist. They live in the NCD register, not in the
// pregnancy lists.
export const relations = {
  husband: { sex: 'm', words: ['pati', 'husband', 'aadmi', 'पति', 'आदमी'] },
  fatherInLaw: { sex: 'm', words: ['sasur', 'father in law', 'ससुर'] },
  motherInLaw: { sex: 'f', words: ['saas', 'saasu', 'mother in law', 'सास'] },
  father: { sex: 'm', words: ['pita', 'papa', 'father', 'पिता'] },
  mother: { sex: 'f', words: ['maa', 'mata', 'mother', 'माँ', 'माता'] },
  brotherInLaw: { sex: 'm', words: ['devar', 'jeth', 'brother in law', 'देवर', 'जेठ'] },
  sisterInLaw: { sex: 'f', words: ['devrani', 'jethani', 'nanad', 'sister in law', 'देवरानी', 'जेठानी', 'ननद'] },
  son: { sex: 'm', words: ['beta', 'son', 'बेटा'] },
  daughter: { sex: 'f', words: ['beti', 'daughter', 'बेटी'] },
};
const addWords = ['jodo', 'jod do', 'jodiye', 'add', 'add karo', 'naam likho', 'जोड़ो', 'जोड़ दो', 'जोड़िए', 'जोडो'];
const fillers = new Set(['ka', 'ki', 'ke', 'ko', 'ji', 'naam', 'name', 'hai', 'is', 'umar', 'age', 'aur', 'and', 'का', 'की', 'के', 'को', 'जी', 'नाम', 'है', 'उम्र']);

export function members(events, households) {
  const byId = new Map(households.map((h) => [h.id, h]));
  return events
    .filter((e) => e.kind === 'member' && byId.has(e.person))
    .map((e) => {
      const home = byId.get(e.person);
      return {
        id: 'mem-' + e.id,
        name: e.name,
        hi: e.name,
        native: e.name,
        village: home.village,
        worker: home.worker,
        age: e.age ?? null,
        sex: relations[e.relation]?.sex || null,
        relation: e.relation,
        household: home.id,
        member: true,
      };
    });
}
export const adults = (events, households) => [...households, ...members(events, households)];

// A member named in the sentence, preferring one from the given household.
export function findMember(input, list, household = null) {
  const text = pad(normalize(input));
  const hits = list.filter((m) => m.member && text.includes(pad(normalize(m.name.split(' ')[0]))));
  return hits.find((m) => m.household === household) || (hits.length === 1 ? hits[0] : null);
}

// "Rekha ke pati Ramesh, umar adtalis, jodo".
export function parseMember(input) {
  const text = normalize(input);
  if (!hasAny(text, addWords)) return null;
  const tokens = text.split(' ');
  for (const [relation, r] of Object.entries(relations)) {
    const w = norm(r.words).find((x) => pad(text).includes(pad(x)));
    if (!w) continue;
    const after = tokens.slice(tokens.indexOf(w.split(' ').at(-1)) + 1);
    const name = after.find((x) => !fillers.has(x) && !/\d/.test(x) && spokenNumber(x, 'hi') == null && !norm(addWords).includes(x));
    if (!name) return null;
    const age = clauses(input).map((c) => numberNear(c, words.age, words.ageAfter)).find((n) => n != null && n >= 18 && n <= 110) ?? null;
    const people = findPeople(input);
    return { kind: 'member', relation, name: name[0].toUpperCase() + name.slice(1), age, person: people.length === 1 ? people[0].id : null };
  }
  return null;
}
