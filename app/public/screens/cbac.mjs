import { cbacScore, parseCbac, latestCbac } from '../cbac.mjs';
import { depthText } from '../i18n/depth.mjs';
import { state, escape, action, label, person, dayText, idkey, toast } from '../state.mjs';
import { households, workers } from '../register.mjs';
import { speak } from '../audio.mjs';
import { listenOnce } from '../voice/one-shot.mjs';
import { saidYes } from '../tasks.mjs';
import { put } from '../storage.mjs';
import { sync } from '../sync.mjs';
import { newId } from '../identity.mjs';
import { icon } from '../icons.mjs';
import { render } from './frame.mjs';

const dt = (key, values, lang = state.language) => depthText(lang, key, values);
const day = (iso) => dayText(iso.slice(0, 10));

// One line a person can hear: score, risk, referral signs and what was not said.
export function cbacLine(entry, lang = state.language) {
  const r = cbacScore(entry);
  const parts = [dt(r.atRisk ? 'cbacAtRisk' : 'cbacLowRisk', { score: r.score }, lang)];
  if (r.signs.length)
    parts.push(dt(r.tb ? 'cbacReferTb' : 'cbacRefer', { signs: r.signs.map((s) => dt('cbacSign_' + s, {}, lang)).join(', ') }, lang));
  if (r.missing.length) parts.push(dt('cbacMissing', { items: r.missing.map((k) => dt('cbacItem_' + k, {}, lang)).join(', ') }, lang));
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

const chip = (r) =>
  r.refer
    ? '<span class="sev sev-urgent">' + escape(dt(r.tb ? 'cbacChipTb' : 'cbacChipRefer')) + '</span>'
    : r.atRisk
      ? '<span class="sev sev-review">' + escape(dt('cbacChipRisk', { score: r.score })) + '</span>'
      : '<span class="sev sev-ok">' + escape(dt('cbacChipLow', { score: r.score })) + '</span>';

// Adults with a checklist, those needing referral or at risk first.
export function cbacList() {
  const mine =
    state.page === 'supervisor' ? households.filter((h) => !h.legacy) : households.filter((h) => h.worker === (state.worker || workers[0]) && !h.legacy);
  const needle = (state.search || '').trim().toLowerCase();
  const rank = (r) => (r.refer ? 0 : r.atRisk ? 1 : 2);
  return (
    mine
      .filter((h) => !needle || [h.name, h.hi, h.native, h.village].join(' ').toLowerCase().includes(needle))
      .map((h) => ({ h, e: latestCbac(state.cbac || [], h.id) }))
      .filter(({ e }) => e)
      .map(({ h, e }) => ({ h, e, r: cbacScore(e) }))
      .sort((a, b) => rank(a.r) - rank(b.r) || b.r.score - a.r.score || a.h.name.localeCompare(b.h.name))
      .map(
        ({ h, e, r }) =>
          '<button class="visitrow" data-act="mother" data-id="' +
          escape(h.id) +
          '"><span class="grow"><strong>' +
          escape(label(h)) +
          '</strong><small>' +
          escape(h.village + ' · ' + day(e.at) + ' · ' + cbacLine(e)) +
          '</small></span>' +
          chip(r) +
          icon('chev') +
          '</button>',
      )
      .join('') || '<p class="empty">' + escape(dt('cbacEmpty')) + '</p>'
  );
}

// The profile's section: the latest checklist and how to record a new one.
export function cbacSection(h) {
  const e = latestCbac(state.cbac || [], h.id);
  return (
    '<section class="panel" id="cbacSection"><div class="panel-head"><h2>' +
    escape(dt('cbacTitle')) +
    '</h2>' +
    (e ? chip(cbacScore(e)) : '') +
    '</div><p>' +
    escape(e ? day(e.at) + ' · ' + cbacLine(e) : dt('cbacNone')) +
    '</p><div class="actions">' +
    action('cbacListen', dt('cbacRecord'), 'mic', 'secondary') +
    '</div></section>'
  );
}

async function save(entry) {
  const h = person(entry.person);
  const event = { id: newId(), worker: h.worker, at: new Date().toISOString(), confirmed: true, ...entry };
  await put(idkey('cbac', event.id), event);
  await sync();
  toast(dt('cbacSaved'));
  render();
}

// A spoken checklist: read back with its score and saved only after a yes.
export async function handleCbacWords(words, fallbackPerson = null) {
  const lang = state.dictation;
  const parsed = parseCbac(words);
  const who = parsed.person || fallbackPerson;
  const { person: _, ...entry } = parsed;
  if (!who) {
    toast(dt('cbacUnclear', {}, lang));
    speak(dt('cbacUnclear', {}, lang), lang);
    return true;
  }
  const h = person(who);
  if (entry.age == null && h.age) entry.age = h.age;
  const question = [label(h), heard(entry, lang), cbacLine(entry, lang), dt('cbacConfirm', {}, lang)].filter(Boolean).join('. ');
  toast(question);
  await new Promise((done) => speak(question, lang, done));
  let answer = '';
  try {
    answer = await listenOnce();
  } catch {
    /* Silence: nothing is saved. */
  }
  if (saidYes(answer, lang)) await save({ person: who, ...entry });
  else toast(dt('cbacNotSaved', {}, lang));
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

