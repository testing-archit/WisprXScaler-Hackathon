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

export function practiceDetails(i, base = new Date()) {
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
    const lmp = startDay(base) - (week * 7 + extraDays(i)) * DAY;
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
