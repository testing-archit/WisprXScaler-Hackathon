import { normalize } from './i18n/numbers.mjs';
import { findPeople } from './extract.mjs';
import { gestationAt } from './pregnancy.mjs';

// Family planning methods under the national programme, how ASHAs name them,
// and when the follow-up or next supply falls due after the start date.
// Intervals are demo settings from the MoHFW family planning guidelines, to be
// checked by a clinician.
export const methods = {
  ppiucd: { aliases: ['ppiucd', 'iucd', 'copper t', 'copper-t', 'coppert', 'cu t', 'कॉपर टी', 'कॉपर-टी', 'छल्ला', 'chhalla'], followUp: [42, 90, 180] },
  antara: { aliases: ['antara', 'injection', 'sui', 'अंतरा', 'इंजेक्शन', 'सुई'], repeat: 90 },
  chhaya: { aliases: ['chhaya', 'chaya', 'saheli', 'weekly pill', 'छाया', 'सहेली'], repeat: 90 },
  malaN: { aliases: ['mala n', 'mala-n', 'mala', 'daily pill', 'goli khane wali', 'माला', 'माला एन'], repeat: 28 },
  condom: { aliases: ['condom', 'nirodh', 'कंडोम', 'निरोध'], repeat: 30 },
  femaleSterilisation: { aliases: ['nasbandi', 'operation', 'sterilisation', 'tubectomy', 'नसबंदी', 'ऑपरेशन'], followUp: [7, 30] },
  maleSterilisation: { aliases: ['nsv', 'purush nasbandi', 'pati ki nasbandi', 'vasectomy', 'पुरुष नसबंदी', 'पति की नसबंदी'], followUp: [7, 90] },
  lam: { aliases: ['lam', 'stanpan vidhi', 'स्तनपान विधि', 'lactational'], until: 180 },
  none: { aliases: ['koi tarika nahi', 'kuch nahi', 'none', 'no method', 'कोई तरीका नहीं', 'कुछ नहीं'] },
};

const DAY = 86400000;
const iso = (t) => new Date(t).toISOString().slice(0, 10);
const day0 = (d) => {
  const x = new Date(d);
  return Date.UTC(x.getUTCFullYear(), x.getUTCMonth(), x.getUTCDate());
};

// When this method next needs the ASHA: a follow-up check, a resupply or a
// repeat dose, or the end of LAM's six months.
export function nextDue(method, since, now = new Date(), birthDate = null) {
  const m = methods[method];
  const start = day0(since);
  const today = day0(now);
  if (!m || method === 'none') return null;
  if (m.followUp) {
    const next = m.followUp.map((d) => start + d * DAY).find((t) => t >= today - 14 * DAY);
    return next ? iso(next) : null;
  }
  if (m.repeat) {
    let t = start + m.repeat * DAY;
    while (t < today - 14 * DAY) t += m.repeat * DAY;
    return iso(t);
  }
  if (m.until && birthDate) return iso(day0(birthDate) + m.until * DAY);
  return null;
}

// Where a woman stands: her current method and when it is due, or what she needs.
export function fpStatus(events, household = {}, now = new Date()) {
  const mine = events.filter((e) => e.person === household.id).sort((a, b) => a.at.localeCompare(b.at));
  const adopted = mine.filter((e) => e.kind === 'adopted');
  const current = adopted.at(-1) || null;
  const planned = mine.filter((e) => e.kind === 'planned').at(-1) || null;
  const today = iso(day0(now));
  const delivered = !!household.birthDate;
  const due = current ? nextDue(current.method, current.at, now, household.birthDate) : null;
  let need = null;
  if (current && current.method !== 'none' && due && due < today) need = 'overdue';
  else if (current && current.method !== 'none' && due && due <= iso(day0(now) + 7 * DAY)) need = 'dueSoon';
  else if (delivered && (!current || current.method === 'none')) need = 'counselPostpartum';
  else if (!delivered && !planned && (gestationAt(household.lmp, now)?.weeks ?? 0) >= 28) need = 'counselPlan';
  return { current, planned, due, need, history: mine };
}

// "Rekha ne copper-T lagwaya", "Anita antara injection lagwayegi", "Sita koi tarika nahi".
export function parseFp(words) {
  const text = ' ' + normalize(words).replace(/-/g, ' ') + ' ';
  const method = Object.keys(methods).find((k) =>
    methods[k].aliases.some((a) => text.includes(' ' + normalize(a).replace(/-/g, ' ') + ' ')),
  );
  if (!method) return null;
  const people = findPeople(words);
  // Future tense or "chahti hai" records a plan for after delivery.
  const planned = /(egi|enge|ega|chahti|chahte|wants|will|plan|एगी|ेगी|ेंगे|चाहती|चाहते)(\s|$)/u.test(text);
  return { method, person: people.length === 1 ? people[0].id : null, kind: method === 'none' ? 'adopted' : planned ? 'planned' : 'adopted' };
}

export function validFpEvent(e, workers, households) {
  return (
    e &&
    typeof e.id === 'string' &&
    /^[a-z0-9-]{8,64}$/i.test(e.id) &&
    e.confirmed === true &&
    workers.includes(e.worker) &&
    Object.hasOwn(methods, e.method) &&
    ['adopted', 'planned'].includes(e.kind) &&
    Number.isFinite(Date.parse(e.at)) &&
    households.some((h) => h.id === e.person)
  );
}

// Fictional records for the delivered practice women and a few in late pregnancy.
export function seedFp(households, now = new Date()) {
  const byId = Object.fromEntries(households.map((h) => [h.id, h]));
  const at = (daysAgo) => new Date(day0(now) - daysAgo * DAY + 11 * 3600000).toISOString();
  const rows = [];
  const add = (id, method, kind, daysAgo) =>
    byId[id] && rows.push({ id: 'seed-fp-' + id + '-' + method, person: id, worker: byId[id].worker, method, kind, at: at(daysAgo), confirmed: true });
  const delivered = households.filter((h) => h.birthDate && !h.legacy);
  const days = (h) => Math.round((day0(now) - Date.parse(h.birthDate + 'T00:00:00Z')) / DAY);
  // Copper-T at delivery; LAM while breastfeeding; Chhaya from the first week;
  // condoms from day 3 with the monthly resupply now overdue; the first woman
  // has no method yet.
  if (delivered[1]) add(delivered[1].id, 'ppiucd', 'adopted', days(delivered[1]));
  if (delivered[2]) add(delivered[2].id, 'lam', 'adopted', days(delivered[2]));
  if (delivered[3]) add(delivered[3].id, 'chhaya', 'adopted', days(delivered[3]) - 7);
  if (delivered[4]) add(delivered[4].id, 'condom', 'adopted', days(delivered[4]) - 3);
  const late = households.filter((h) => !h.birthDate && !h.legacy && (gestationAt(h.lmp, now)?.weeks ?? 0) >= 28);
  late.slice(0, 2).forEach((h, k) => add(h.id, k ? 'antara' : 'ppiucd', 'planned', 10 + k));
  return rows;
}
