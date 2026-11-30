import { findFlags } from './rules.config.mjs';
import { validateExtra } from './visit-types.mjs';
import { demoWorkers, practiceHouseholds } from './demo-data.mjs';
import { careSigns } from './i18n/care.mjs';
import { practiceDetails, latestBabyWeight } from './seed-history.mjs';
export const workers = demoWorkers.map((w) => w.name);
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
// Two active namesakes for the practice transcript, which needs a village choice.
const namesakes = [
  ['Sunita Devi', 'सुनीता देवी', 'Rampur East', 0],
  ['Sunita Devi', 'सुनीता देवी', 'Rampur West', 0],
];
const previousHomes = entries.map(([name, hi, village, worker], index) => ({
  id: 'home-' + (index + 1),
  name,
  hi,
  village,
  worker: workers[worker],
}));
export const households = [
  // Practice women carry an LMP, age and history so profiles and trends work.
  ...practiceHouseholds.map((p, i) => ({ ...p, ...practiceDetails(i) })),
  ...previousHomes
    .filter((old) => !practiceHouseholds.some((p) => p.id === old.id))
    .map((p) => ({ ...p, legacy: true })),
  ...namesakes.map(([name, hi, village, worker], index) => ({
    id: 'home-' + (entries.length + index + 1),
    name,
    hi,
    village,
    worker: workers[worker],
  })),
];
const seedCount = households.length;
export function loadHouseholds(additions) {
  households.splice(seedCount, households.length - seedCount, ...additions);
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
  ...Object.fromEntries(careSigns.map((s) => [s, s])),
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
export function reasons(v) {
  return findFlags(v).map((r) => r.id);
}
export function validate(v, knownHouseholds = households) {
  const typeIssue = validateExtra(v);
  if (typeIssue) return typeIssue;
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
    !v.symptoms.length &&
    !Object.keys(v.extra || {}).length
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
  return practiceHouseholds.map((p, i) => {
    const date = new Date(base);
    date.setDate(date.getDate() - (i < 3 ? 0 : (i % 5) + 1));
    date.setHours(9, 45 - i * 12, 0, 0);
    if (date >= base) date.setTime(base.getTime() - (1 + i) * 60000);
    return {
      id: 'seed-' + p.id,
      person: p.id,
      at: date.toISOString(),
      type: i % 6 === 5 ? 'pnc' : 'anc',
      extra: i % 6 === 5 ? { babyWeight: latestBabyWeight(i), babyTemperature: 36.6 } : {},
      month: i % 6 === 5 ? null : 3 + (i % 6),
      systolic: i === 1 ? 148 : 112 + (i % 4) * 4,
      diastolic: i === 1 ? 94 : 72 + (i % 3) * 2,
      weight: i === 2 ? 46.4 : null,
      hb: i === 8 ? 6.8 : i === 20 ? 9.4 : null,
      iron: i % 3 !== 0,
      symptoms: [],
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
