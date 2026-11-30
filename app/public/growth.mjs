import { wfaBoys, wfaGirls } from './who-wfa.mjs';
import { normalize, spokenNumber } from './i18n/numbers.mjs';
import { findPeople } from './extract.mjs';

// Growth monitoring for children under five: weight-for-age against the WHO
// Child Growth Standards, monthly weighing, and faltering between weighings.
const DAY = 86400000;
const MONTH_DAYS = 30.4375;

export function ageMonths(birthDate, at = new Date()) {
  const birth = Date.parse(birthDate + 'T00:00:00Z');
  const t = new Date(at).getTime();
  if (!Number.isFinite(birth) || t < birth) return null;
  return (t - birth) / DAY / MONTH_DAYS;
}

// L, M, S at a fractional age, interpolated between completed months.
function lms(sex, months) {
  const table = sex === 'female' ? wfaGirls : wfaBoys;
  if (months < 0 || months > 60) return null;
  const i = Math.min(59, Math.floor(months));
  const f = months - i;
  return table[i].map((v, k) => v + (table[i + 1][k] - v) * f);
}

// WHO LMS z-score: ((X/M)^L − 1) / (L·S).
export function wfaZ(sex, months, weight) {
  const p = lms(sex, months);
  if (!p || !Number.isFinite(weight) || weight <= 0) return null;
  const [L, M, S] = p;
  const z = L === 0 ? Math.log(weight / M) / S : (Math.pow(weight / M, L) - 1) / (L * S);
  return Math.round(z * 100) / 100;
}

// The weight at a given z-score, for drawing the −2 and −3 SD lines.
export function wfaWeightAt(sex, months, z) {
  const p = lms(sex, months);
  if (!p) return null;
  const [L, M, S] = p;
  return L === 0 ? M * Math.exp(S * z) : M * Math.pow(1 + L * S * z, 1 / L);
}

export function wfaCategory(z) {
  if (z == null) return null;
  return z < -3 ? 'severe' : z < -2 ? 'moderate' : 'normal';
}

// A child's weighings, from the growth register and, for a newborn, the
// baby weights recorded at postnatal visits.
export function childWeighings(child, ledger, visits = []) {
  const own = ledger
    .filter((e) => e.kind === 'weight' && e.childId === child.id)
    .map((e) => ({ id: e.id, at: e.at, weight: e.weight }));
  const fromPnc = child.newborn
    ? visits
        .filter((v) => v.person === child.mother && v.type === 'pnc' && Number.isFinite(v.extra?.babyWeight))
        .map((v) => ({ id: v.id, at: v.at, weight: v.extra.babyWeight }))
    : [];
  return [...own, ...fromPnc].sort((a, b) => a.at.localeCompare(b.at));
}

export function growthStatus(child, weighings, now = new Date()) {
  const months = ageMonths(child.birthDate, now);
  const last = weighings.at(-1) || null;
  const z = last ? wfaZ(child.sex, ageMonths(child.birthDate, last.at), last.weight) : null;
  const findings = [];
  const category = wfaCategory(z);
  if (category === 'severe') findings.push({ id: 'severeUnderweight', severity: 'urgent' });
  else if (category === 'moderate') findings.push({ id: 'moderateUnderweight', severity: 'review' });
  // Faltering: no gain between the last two weighings at least 25 days apart.
  const prev = [...weighings].reverse().find((w) => last && (Date.parse(last.at) - Date.parse(w.at)) / DAY >= 25);
  if (prev && last.weight <= prev.weight && months >= 1)
    findings.push({ id: 'faltering', severity: 'review', values: { from: prev.weight, to: last.weight } });
  // Monthly weighing, from one month of age.
  const sinceLast = last ? (now.getTime() - Date.parse(last.at)) / DAY : Infinity;
  if (months != null && months >= 1 && months <= 60 && sinceLast > 35) findings.push({ id: 'weighingDue', severity: 'watch' });
  return { months, last, z, category, findings, under5: months != null && months <= 60 };
}

// "Golu ka wazan saade aath kilo", "Rekha ki beti 6 kilo": a weight for one child.
export function parseWeighing(words, children, code = 'hi') {
  const text = ' ' + normalize(words) + ' ';
  if (!/(wazan|vajan|weight|वज़न|वजन|kilo|kg|किलो)/u.test(text)) return null;
  let child = children.find((c) => [c.name, c.hi].filter(Boolean).some((n) => text.includes(' ' + normalize(n) + ' ')));
  // Through the mother's name only when the child is mentioned: "Rekha ka wazan"
  // is her own weight, "Rekha ki beti ka wazan" is her daughter's.
  if (!child && /(beta|beti|bete|bachcha|bachche|bachchi|baby|son|daughter|child|बेटा|बेटी|बेटे|बच्चा|बच्चे|बच्ची)/u.test(text)) {
    const mothers = findPeople(words).map((p) => p.id);
    const theirs = children.filter((c) => mothers.includes(c.mother));
    if (theirs.length === 1) child = theirs[0];
  }
  const cleaned = String(words).replace(/\s*(kilo(gram)?s?|kgs?|किलो)\b/giu, ' ');
  const tokens = normalize(cleaned).split(' ');
  let weight = null;
  for (let i = 0; i < tokens.length && weight == null; i++)
    for (let j = Math.min(tokens.length, i + 4); j > i; j--) {
      const phrase = tokens.slice(i, j).join(' ');
      // Workers mix languages: Hindi number words count whatever language is set.
      const n = spokenNumber(phrase, code) ?? spokenNumber(phrase, 'hi') ?? spokenNumber(phrase, 'en');
      if (Number.isFinite(n) && n >= 1 && n <= 35) {
        weight = n;
        break;
      }
    }
  if (!child || weight == null) return { child: child?.id || null, weight };
  return { child: child.id, weight };
}

export function validGrowthEvent(e, workers, households, children) {
  if (!e || typeof e.id !== 'string' || !/^[a-z0-9-]{8,64}$/i.test(e.id) || e.confirmed !== true) return false;
  if (!workers.includes(e.worker) || !Number.isFinite(Date.parse(e.at))) return false;
  if (e.kind === 'weight')
    return children.some((c) => c.id === e.childId) && Number.isFinite(e.weight) && e.weight >= 1 && e.weight <= 35;
  return false;
}

// Fictional children for the practice register: two under-fives in each
// ASHA's first homes with four monthly weighings, and the newborns of
// delivered mothers. One child is severely and one moderately underweight,
// and one has stopped gaining.
const names = [
  ['Golu', 'गोलू', 'male'],
  ['Pinki', 'पिंकी', 'female'],
  ['Raju', 'राजू', 'male'],
  ['Guddi', 'गुड्डी', 'female'],
  ['Aman', 'अमन', 'male'],
  ['Riya', 'रिया', 'female'],
  ['Sonu', 'सोनू', 'male'],
  ['Anjali', 'अंजलि', 'female'],
  ['Ravi', 'रवि', 'male'],
  ['Soni', 'सोनी', 'female'],
];
export function seedChildren(households, now = new Date()) {
  const children = [];
  const weights = [];
  const byWorker = {};
  for (const h of households.filter((h) => !h.legacy)) (byWorker[h.worker] ||= []).push(h);
  let k = 0;
  Object.values(byWorker).forEach((homes) => {
    homes.slice(0, 2).forEach((mother) => {
      const [name, hi, sex] = names[k % names.length];
      const ageMonths = 8 + ((k * 7) % 40);
      const birth = new Date(now.getTime() - ageMonths * MONTH_DAYS * DAY).toISOString().slice(0, 10);
      const child = { id: 'child-' + mother.id, mother: mother.id, worker: mother.worker, name, hi, sex, birthDate: birth };
      children.push(child);
      // z-score path: k 1 severe, k 4 moderate, k 6 faltering, others near the median.
      const z = k === 1 ? -3.4 : k === 4 ? -2.5 : k % 3 === 0 ? -0.4 : -1.1;
      for (let m = 3; m >= 0; m--) {
        const at = new Date(now.getTime() - (m * 30 + 4) * DAY);
        const months = ageMonths - m;
        let w = wfaWeightAt(sex, months, z);
        if (k === 6 && m < 2) w = wfaWeightAt(sex, ageMonths - 2, z) - (1 - m) * 0.05;
        weights.push({ id: 'seed-growth-' + mother.id + '-' + m, kind: 'weight', childId: child.id, worker: mother.worker, weight: Math.round(w * 10) / 10, at: at.toISOString(), confirmed: true });
      }
      k++;
    });
  });
  return { children, weights };
}

// Newborns of delivered mothers become children in the growth register.
export function newbornChildren(households) {
  return households
    .filter((h) => h.birthDate && !h.legacy)
    .map((h, i) => ({
      id: 'baby-' + h.id,
      mother: h.id,
      worker: h.worker,
      name: 'Baby of ' + h.name.split(' ')[0],
      hi: h.hi ? h.hi.split(' ')[0] + ' का बच्चा' : '',
      sex: i % 2 ? 'male' : 'female',
      birthDate: h.birthDate,
      newborn: true,
    }));
}
