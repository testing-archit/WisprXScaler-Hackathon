import { practiceHouseholds } from './demo-data.mjs';
import { findFlags } from './rules.config.mjs';

// Fictional pregnancy details and earlier antenatal visits for the practice
// register, so profiles, trends and analytics have a history to work with.
// Each woman's current week matches her latest seeded visit (month 3–7), and a
// few carry a deliberate pattern: rising or persistent BP, falling Hb, low
// weight gain, missed iron, or a missed antenatal check.
const DAY = 86400000;
const iso = (t) => new Date(t).toISOString().slice(0, 10);
const delivered = (i) => i % 6 === 5;
// A few days past the whole week, so gestation reads like real dating.
const extraDays = (i) => (i * 3) % 7;
export const currentWeek = (i) => (delivered(i) ? 41 : 4 * (3 + (i % 6)) + 2);

function startDay(base) {
  return Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate());
}

// Delivered women: days since birth, and birth weight in kg.
const births = { 5: [4, 2.6], 11: [9, 2.75], 17: [17, 2.9], 23: [25, 3.05], 29: [38, 3.2] };
// Days after birth of earlier newborn visits. 11 loses over 10% in week one,
// 23 has not regained birth weight by day 14, 29 missed the day-28 visit.
const newbornVisits = { 5: [], 11: [3], 17: [3, 7], 23: [3, 7, 14], 29: [3, 7, 14, 21] };
function babyWeight(i, day) {
  const bw = births[i][1];
  const factor =
    i === 11 ? (day <= 3 ? 0.93 : 0.88) : i === 23 ? (day <= 3 ? 0.94 : day <= 7 ? 0.93 : 0.95) : day <= 3 ? 0.95 : day <= 7 ? 0.99 : 1 + (day - 7) * 0.012;
  return Math.round(bw * factor * 100) / 100;
}
// The latest seeded postnatal visit, a few days ago.
const latestPncDaysAgo = (i) => (i < 3 ? 0 : (i % 5) + 1);
export function latestBabyWeight(i) {
  return babyWeight(i, births[i][0] - latestPncDaysAgo(i));
}

export function practiceDetails(i, base = new Date()) {
  if (births[i]) {
    const [daysAgo, birthWeight] = births[i];
    const birth = startDay(base) - daysAgo * DAY;
    const lmp = birth - (273 + (i % 7)) * DAY;
    return {
      lmp: iso(lmp),
      edd: iso(lmp + 280 * DAY),
      birthDate: iso(birth),
      birthWeight,
      age: 18 + ((i * 7) % 19),
      previous: i % 4,
      caesarean: i === 16,
      stillbirth: i === 22,
      miscarriage: i === 9,
      delivered: true,
    };
  }
  const lmp = startDay(base) - (currentWeek(i) * 7 + extraDays(i)) * DAY;
  return {
    lmp: iso(lmp),
    edd: iso(lmp + 280 * DAY),
    age: 18 + ((i * 7) % 19),
    previous: i % 4,
    caesarean: i === 16,
    stillbirth: i === 22,
    miscarriage: i === 9,
    delivered: delivered(i),
  };
}

// Patterns by household index: [weeks of earlier visits, value overrides per visit].
const stories = {
  1: { weeks: [8, 14], bp: [[124, 80], [142, 90]] }, // persistent raised BP
  7: { weeks: [8], bp: [[104, 66]] }, // BP rising fast
  8: { weeks: [8, 16], hb: [9.8, 8.1] }, // Hb falling
  20: { weeks: [8, 16], hb: [10.6, 9.9] }, // anaemia not improving
  2: { weeks: [8, 16], weight: [45.6, 46.0] }, // low weight gain
  6: { weeks: [8], iron: [false] }, // iron missed twice
  10: { weeks: [8] }, // ANC 2 missed
};

export function seedHistory(base = new Date()) {
  const out = [];
  practiceHouseholds.forEach((p, i) => {
    const week = currentWeek(i);
    const story = stories[i] || {};
    const weeks = story.weeks || (delivered(i) ? [10, 20, 30, 37] : [8, 16, 24, 30].filter((w) => w <= week - 4));
    const lmp = Date.parse(practiceDetails(i, base).lmp + 'T00:00:00Z');
    if (births[i]) {
      const birth = Date.parse(practiceDetails(i, base).birthDate + 'T00:00:00Z');
      newbornVisits[i].forEach((day, k) => {
        out.push({
          id: 'hist-' + p.id + '-pnc' + (k + 1),
          person: p.id,
          at: new Date(birth + day * DAY + (10 * 60 + (i % 5) * 9) * 60000 - 330 * 60000).toISOString(),
          type: 'pnc',
          extra: { babyWeight: babyWeight(i, day), babyTemperature: 36.7 },
          month: null,
          systolic: 112,
          diastolic: 74,
          hb: null,
          weight: null,
          iron: true,
          symptoms: [],
          next: null,
          historic: true,
        });
      });
    }
    weeks.forEach((w, k) => {
      const at = new Date(lmp + w * 7 * DAY + (9 * 60 + 30 + (i % 5) * 7) * 60000 - 330 * 60000);
      const visit = {
        id: 'hist-' + p.id + '-' + (k + 1),
        person: p.id,
        at: at.toISOString(),
        type: 'anc',
        extra: {},
        month: Math.max(1, Math.ceil(w / 4.35)),
        systolic: story.bp?.[k]?.[0] ?? 104 + (i % 5) * 3 + k * 2,
        diastolic: story.bp?.[k]?.[1] ?? 66 + (i % 4) * 2 + k,
        hb: story.hb?.[k] ?? Math.round((11.2 + (i % 3) * 0.4 + (k % 2) * 0.2) * 10) / 10,
        weight:
          story.weight?.[k] ??
          Math.round((44 + (i % 9) + (w > 13 ? 1.2 + (w - 13) * 0.45 : w * 0.09)) * 10) / 10,
        iron: story.iron?.[k] ?? true,
        symptoms: [],
        next: null,
      };
      if (delivered(i) && k === weeks.length - 1) visit.extra = { deliveryEscort: true };
      // Earlier flags were already seen by the ANM, so they do not refill her queue.
      visit.reviewed = true;
      visit.historic = true;
      if (!findFlags(visit).length) delete visit.reviewed;
      out.push(visit);
    });
  });
  return out;
}

export function withPracticeDetails(households, base = new Date()) {
  return households.map((h) => {
    const i = practiceHouseholds.findIndex((p) => p.id === h.id);
    return i < 0 || h.lmp ? h : { ...practiceDetails(i, base), ...h };
  });
}
