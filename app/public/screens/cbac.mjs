import { cbacScore, parseCbac, parseScreening, parseNcdEvent, parseMember, ncdStatus, needOrder, screeningResult, adults, members, findMember } from '../cbac.mjs';
import { ncdHeaders, ncdRows } from '../ncd-export.mjs';
import { depthText } from '../i18n/depth.mjs';
import { state, escape, action, label, person, dayText, idkey, toast } from '../state.mjs';
import { households, workers, dateKey } from '../register.mjs';
import { speak } from '../audio.mjs';
import { listenOnce } from '../voice/one-shot.mjs';
import { saidYes } from '../tasks.mjs';
import { put } from '../storage.mjs';
import { sync } from '../sync.mjs';
import { newId } from '../identity.mjs';
import { icon } from '../icons.mjs';
import { render } from './frame.mjs';
import { saveCSV } from './detail.mjs';

const dt = (key, values, lang = state.language) => depthText(lang, key, values);
const day = (iso) => dayText(iso.slice(0, 10));

// One line a person can hear: score, risk, referral signs and what was not said.
export function cbacLine(entry, lang = state.language) {
  const r = cbacScore(entry);
  const parts = [dt(r.atRisk ? 'cbacAtRisk' : 'cbacLowRisk', { score: r.score }, lang)];
  if (r.signs.length)
    parts.push(dt(r.tb ? 'cbacReferTb' : 'cbacRefer', { signs: r.signs.map((s) => dt('cbacSign_' + s, {}, lang)).join(', ') }, lang));
  if (r.tracing) parts.push(dt('cbacTracing', {}, lang));
  if (r.missing.length) parts.push(dt('cbacMissing', { items: r.missing.map((k) => dt('cbacItem_' + k, {}, lang)).join(', ') }, lang));
  return parts.join(' ');
}

export function screeningLine(s, lang = state.language) {
  const r = screeningResult(s);
  const parts = [];
  if (s.systolic != null) parts.push(dt('ncdBp', { bp: s.systolic + '/' + s.diastolic, result: dt('ncdResult_' + r.bp, {}, lang) }, lang));
  if (s.sugar != null) parts.push(dt('ncdSugar', { sugar: s.sugar, result: dt('ncdResult_' + r.sugar, {}, lang) }, lang));
  return parts.join(' ');
}

// What she said, item by item, for the readback.
function heard(entry, lang) {
  const yesNo = (v) => dt(v ? 'cbacYes' : 'cbacNo', {}, lang);
  const items = [];
  if (entry.age != null) items.push(dt('cbacItem_age', {}, lang) + ' ' + entry.age);
  if (entry.waist != null) items.push(dt('cbacItem_waist', {}, lang) + ' ' + entry.waist + ' cm');
  if (entry.tobacco != null) items.push(dt('cbacItem_tobacco', {}, lang) + ' ' + dt('cbacTobacco_' + entry.tobacco, {}, lang));
  if (entry.alcohol != null) items.push(dt('cbacItem_alcohol', {}, lang) + ' ' + yesNo(entry.alcohol));
  if (entry.inactive != null) items.push(dt('cbacItem_inactive', {}, lang) + ' ' + yesNo(entry.inactive));
  if (entry.familyHistory != null) items.push(dt('cbacItem_familyHistory', {}, lang) + ' ' + yesNo(entry.familyHistory));
  return items.join('. ');
}

const needClass = { urgentBp: 'sev-urgent', referTb: 'sev-urgent', refill: 'sev-review', confirmPhc: 'sev-review', screen: 'sev-review', cbacDue: 'sev-watch' };
const needChip = (st) =>
  st.need
    ? '<span class="sev ' + needClass[st.need] + '">' + escape(dt('ncdNeed_' + st.need)) + '</span>'
    : st.checklist
      ? '<span class="sev sev-ok">' + escape(dt('cbacChipLow', { score: st.score.score })) + '</span>'
      : '';

function statusLine(st, lang = state.language) {
  const parts = [];
  if (st.checklist) parts.push(day(st.checklist.at) + ' · ' + cbacLine(st.checklist, lang));
  if (st.screening) parts.push(day(st.screening.at) + ' · ' + screeningLine(st.screening, lang));
  if (st.sputumSent) parts.push(dt('ncdSputumSent', {}, lang));
  for (const m of st.medicine) parts.push(dt('ncdMedicineOn', { condition: dt('ncdCondition_' + m.condition, {}, lang), date: day(m.at) }, lang));
  return parts.join(' · ');
}

const everyone = () => adults(state.cbac || [], households);
const who = (id) => everyone().find((h) => h.id === id);
const mine = () =>
  state.page === 'supervisor'
    ? everyone().filter((h) => !h.legacy)
    : everyone().filter((h) => h.worker === (state.worker || workers[0]) && !h.legacy);
const relationName = (m) => dt('relation_' + m.relation);

// Adults with a checklist or due one, the most pressing first.
export function cbacList() {
  const needle = (state.search || '').trim().toLowerCase();
  const rank = (st) => (st.need ? needOrder.indexOf(st.need) : 9);
  return (
    mine()
      .filter((h) => !needle || [h.name, h.hi, h.native, h.village].join(' ').toLowerCase().includes(needle))
      .map((h) => ({ h, st: ncdStatus(state.cbac || [], h) }))
      .filter(({ st }) => st.checklist || st.need)
      .sort((a, b) => rank(a.st) - rank(b.st) || a.h.name.localeCompare(b.h.name))
      .map(
        ({ h, st }) =>
          '<button class="visitrow" data-act="mother" data-id="' +
          escape(h.household || h.id) +
          '"><span class="grow"><strong>' +
          escape(label(h) + (h.member ? ' · ' + relationName(h) + ', ' + label(who(h.household)) : '')) +
          '</strong><small>' +
          escape(h.village + (st.checklist || st.screening ? ' · ' + statusLine(st) : '')) +
          '</small></span>' +
          needChip(st) +
          icon('chev') +
          '</button>',
      )
      .join('') || '<p class="empty">' + escape(dt('cbacEmpty')) + '</p>'
  );
}

// The profile's section: the latest checklist, screening and treatment.
export function cbacSection(h) {
  const st = ncdStatus(state.cbac || [], h);
  return (
    '<section class="panel" id="cbacSection"><div class="panel-head"><h2>' +
    escape(dt('cbacTitle')) +
    '</h2>' +
    needChip(st) +
    '</div><p>' +
    escape(statusLine(st) || dt('cbacNone')) +
    '</p>' +
    members(state.cbac || [], households)
      .filter((m) => m.household === h.id)
      .map((m) => {
        const ms = ncdStatus(state.cbac || [], m);
        return (
          '<div class="member-row" data-member="' +
          escape(m.id) +
          '"><strong>' +
          escape(m.name + ' · ' + relationName(m) + (m.age ? ', ' + m.age : '')) +
          '</strong> ' +
          needChip(ms) +
          '<small>' +
          escape(statusLine(ms) || dt('cbacNone')) +
          '</small></div>'
        );
      })
      .join('') +
    '<p class="sub">' +
    escape(dt('ncdProfileHint')) +
    '</p><div class="actions">' +
    action('cbacListen', dt('cbacRecord'), 'mic', 'secondary') +
    '</div></section>'
  );
}

async function save(entry) {
  const h = who(entry.person);
  const event = { id: newId(), worker: h.worker, at: new Date().toISOString(), confirmed: true, ...entry };
  await put(idkey('cbac', event.id), event);
  await sync();
  toast(dt(entry.kind ? 'ncdSaved_' + entry.kind : 'cbacSaved'));
  render();
}

async function confirmAndSave(question, entry, lang) {
  toast(question);
  await new Promise((done) => speak(question, lang, done));
  let answer = '';
  try {
    answer = await listenOnce();
  } catch {
    /* Silence: nothing is saved. */
  }
  if (saidYes(answer, lang)) await save(entry);
  else toast(dt('cbacNotSaved', {}, lang));
}

// Any NCD entry by voice: a checklist, a screening result, a sputum sample
// or this month's medicine. Read back and saved only after a yes.
export async function handleCbacWords(words, fallbackPerson = null) {
  const lang = state.dictation;
  const member = parseMember(words);
  if (member) {
    const home = member.person || fallbackPerson;
    if (!home) {
      toast(dt('memberUnclear', {}, lang));
      speak(dt('memberUnclear', {}, lang), lang);
      return true;
    }
    const { person: _p, ...m } = member;
    const text = dt('memberConfirm', { name: m.name, relation: dt('relation_' + m.relation, {}, lang), home: label(person(home)), age: m.age ? ', ' + m.age : '' }, lang);
    await confirmAndSave(text, { person: home, ...m }, lang);
    return true;
  }
  const event = parseNcdEvent(words);
  const screening = !event && parseScreening(words);
  const parsed = event || screening || parseCbac(words);
  const named = findMember(words, everyone(), parsed.person || fallbackPerson);
  const target = named?.id || parsed.person || fallbackPerson;
  if (!target) {
    toast(dt('cbacUnclear', {}, lang));
    speak(dt('cbacUnclear', {}, lang), lang);
    return true;
  }
  const h = who(target);
  const { person: _, ...entry } = parsed;
  if (event) {
    const text = event.kind === 'sputum' ? dt('ncdSputumConfirm', {}, lang) : dt('ncdMedicineConfirm', { condition: dt('ncdCondition_' + event.condition, {}, lang) }, lang);
    await confirmAndSave(label(h) + '. ' + text + ' ' + dt('cbacConfirm', {}, lang), { person: target, ...entry }, lang);
    return true;
  }
  if (screening) {
    const r = screeningResult(entry);
    const advice = r.urgent ? dt('ncdAdviceUrgent', {}, lang) : r.confirm ? dt('ncdAdviceConfirm', {}, lang) : dt('ncdAdviceNormal', {}, lang);
    await confirmAndSave([label(h), screeningLine(entry, lang), advice, dt('cbacConfirm', {}, lang)].join(' '), { person: target, ...entry }, lang);
    return true;
  }
  if (entry.age == null && h.age) entry.age = h.age;
  if (h.sex) entry.sex = h.sex;
  const question = [label(h), heard(entry, lang), cbacLine(entry, lang), dt('cbacConfirm', {}, lang)].filter(Boolean).join('. ');
  await confirmAndSave(question, { person: target, ...entry }, lang);
  return true;
}

export async function cbacByVoice() {
  try {
    const words = await listenOnce();
    await handleCbacWords(words, state.page === 'mother' ? state.activeMother : null);
  } catch {
    toast(dt('cbacUnclear'));
  }
}

export function downloadNcd() {
  saveCSV([ncdHeaders, ...ncdRows(state.cbac || [], mine())], 'ncd-register-' + dateKey() + '.csv');
}
