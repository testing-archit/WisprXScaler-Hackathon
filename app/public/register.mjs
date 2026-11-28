import {validateExtra} from './visit-types.mjs';
export const workers = ['Sunita Kumari', 'Meena Devi', 'Aarti Singh'];
const entries = [
  ['Rekha Devi', 'रेखा देवी', 'Rampur', 0],
  ['Anita Kumari', 'अनीता कुमारी', 'Rampur', 0],
  ['Pooja Devi', 'पूजा देवी', 'Rampur', 0],
  ['Sita Devi', 'सीता देवी', 'Rampur', 0],
  ['Kavita Kumari', 'कविता कुमारी', 'Rampur', 0],
  ['Rani Devi', 'रानी देवी', 'Rampur', 0],
  ['Asha Devi', 'आशा देवी', 'Belwa', 1],
  ['Geeta Devi', 'गीता देवी', 'Belwa', 1],
  ['Nisha Kumari', 'निशा कुमारी', 'Belwa', 1],
  ['Neha Kumari', 'नेहा कुमारी', 'Belwa', 1],
  ['Kiran Devi', 'किरण देवी', 'Belwa', 1],
  ['Usha Devi', 'उषा देवी', 'Madhopur', 2],
  ['Lata Devi', 'लता देवी', 'Madhopur', 2],
  ['Maya Devi', 'माया देवी', 'Madhopur', 2],
  ['Seema Kumari', 'सीमा कुमारी', 'Madhopur', 2],
];
export const households = entries.map(([name, hi, village, worker], index) => ({
  id: 'home-' + (index + 1),
  name,
  hi,
  village,
  worker: workers[worker],
}));
const seedCount=households.length;
export function loadHouseholds(additions){
  households.splice(seedCount,households.length-seedCount,...additions);
}
export const fields = [
  'person',
  'age',
  'month',
  'systolic',
  'diastolic',
  'hb',
  'weight',
  'iron',
  'symptoms',
  'next',
];
export const signs = Object.freeze({
  swelling: 'swelling',
  bleeding: 'bleeding',
  headache: 'severeHeadache',
  vision: 'blurredVision',
  movement: 'reducedFetalMovement',
  seizures: 'convulsions',
  caesarean: 'previousCSection',
  stillbirth: 'previousStillbirth',
  fever: 'fever',
  breathless: 'breathless',
  abdominalPain: 'abdominalPain',
  leakingWater: 'leakingWater',
});
export const limits = {
  systolic: 140,
  diastolic: 90,
  severeHb: 7,
  lowHb: 11,
  youngerAge: 18,
  olderAge: 35,
};
export function reasons(v) {
  const out = [];
  if (v.age != null && (v.age < limits.youngerAge || v.age > limits.olderAge)) out.push('age');
  if (v.systolic >= limits.systolic || v.diastolic >= limits.diastolic) out.push('bp');
  if (v.hb != null && v.hb < limits.severeHb) out.push('severeHb');
  else if (v.hb != null && v.hb < limits.lowHb) out.push('lowHb');
  for (const sign of v.symptoms || []) if (sign !== 'swelling') out.push(sign);
  return out;
}
export function validate(v, knownHouseholds=households) {
  const typeIssue=validateExtra(v);if(typeIssue)return typeIssue;
  if (!knownHouseholds.some((p) => p.id === v.person)) return 'person';
  for (const [key, min, max] of [
    ['age', 10, 65],
    ['month', 1, 10],
    ['systolic', 30, 300],
    ['diastolic', 15, 200],
    ['hb', 1, 25],
    ['weight', 20, 250],
  ]) {
    if (
      v[key] != null &&
      (!Number.isFinite(v[key]) ||
        v[key] < min ||
        v[key] > max ||
        (['age', 'month', 'systolic', 'diastolic'].includes(key) && !Number.isInteger(v[key])))
    )
      return key;
  }
  if (
    (v.systolic == null) !== (v.diastolic == null) ||
    (v.systolic != null && v.systolic <= v.diastolic)
  )
    return 'systolic';
  if (
    v.next &&
    (!/^\d{4}-\d\d-\d\d$/.test(v.next) ||
      Number.isNaN(Date.parse(v.next)) ||
      new Date(v.next).toISOString().slice(0, 10) !== v.next)
  )
    return 'next';
  if (v.iron != null && typeof v.iron !== 'boolean') return 'iron';
  if (!Array.isArray(v.symptoms) || v.symptoms.some((s) => !Object.hasOwn(signs, s)))
    return 'symptoms';
  if (
    !['month', 'systolic', 'hb', 'weight', 'iron', 'next'].some(
      (k) => v[k] != null && v[k] !== '',
    ) &&
    !v.symptoms.length && !Object.keys(v.extra||{}).length
  )
    return 'empty';
  return '';
}
export function dateKey(date = new Date()) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}
export function offsetDate(days, base = new Date()) {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return dateKey(d);
}
export function seedVisits(base = new Date()) {
  return households.map((p, i) => {
    const date = new Date(base);
    date.setDate(date.getDate() - (i < 3 ? 0 : (i % 5) + 1));
    date.setHours(9, 45 - i * 12, 0, 0);
    if (date >= base) date.setTime(base.getTime() - (1 + i) * 60000);
    return {
      id: 'seed-' + p.id,
      person: p.id,
      at: date.toISOString(),
      month: 3 + (i % 6),
      systolic: i === 1 ? 148 : 112 + (i % 4) * 4,
      diastolic: i === 1 ? 94 : 72 + (i % 3) * 2,
      weight: null,
      hb: i === 8 ? 6.8 : null,
      iron: i % 3 !== 0,
      symptoms: i === 1 ? ['swelling'] : [],
      next: offsetDate(i % 3, base),
      reviewed: false,
    };
  });
}
export function latestByPerson(visits) {
  const newest = new Map();
  for (const visit of [...visits].sort((a, b) => b.at.localeCompare(a.at))) {
    if (!newest.has(visit.person)) newest.set(visit.person, visit);
  }
  return [...newest.values()];
}
