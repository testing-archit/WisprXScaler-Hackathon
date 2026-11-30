import { methods, fpStatus, parseFp } from '../fp.mjs';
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

const dt = (key, values) => depthText(state.language, key, values);
const methodName = (m, lang = state.language) => depthText(lang, 'fp_' + m);
const day = (iso) => dayText(iso.slice(0, 10));
const needRank = { overdue: 0, counselPostpartum: 1, dueSoon: 2, counselPlan: 3 };

export function fpLine(st) {
  const parts = [];
  if (st.current) {
    parts.push(dt('fpSince', { method: methodName(st.current.method), date: day(st.current.at) }));
    if (st.due) parts.push(dt('fpDue', { date: dayText(st.due) }));
  } else if (st.planned) parts.push(dt('fpPlanned', { method: methodName(st.planned.method) }));
  return parts.join(' · ');
}
const needChip = (need) =>
  need
    ? '<span class="sev ' +
      (need === 'overdue' ? 'sev-review' : need === 'counselPlan' ? 'sev-watch' : need === 'dueSoon' ? 'sev-watch' : 'sev-review') +
      '">' +
      escape(dt('need_' + need)) +
      '</span>'
    : '';

// The eligible-couple list: women who need something first.
export function fpList() {
  const mine =
    state.page === 'supervisor' ? households.filter((h) => !h.legacy) : households.filter((h) => h.worker === (state.worker || workers[0]) && !h.legacy);
  const needle = (state.search || '').trim().toLowerCase();
  return (
    mine
      .filter((h) => !needle || [h.name, h.hi, h.native, h.village].join(' ').toLowerCase().includes(needle))
      .map((h) => ({ h, st: fpStatus(state.fp || [], h) }))
      .sort((a, b) => (needRank[a.st.need] ?? 9) - (needRank[b.st.need] ?? 9) || a.h.name.localeCompare(b.h.name))
      .map(
        ({ h, st }) =>
          '<button class="visitrow" data-act="mother" data-id="' +
          escape(h.id) +
          '"><span class="grow"><strong>' +
          escape(label(h)) +
          '</strong><small>' +
          escape(h.village + (fpLine(st) ? ' · ' + fpLine(st) : '')) +
          '</small></span>' +
          needChip(st.need) +
          icon('chev') +
          '</button>',
      )
      .join('') || '<p class="empty">—</p>'
  );
}

// The profile's section: current method, what is due, history, and how to record.
export function fpSection(h) {
  const st = fpStatus(state.fp || [], h);
  const options = Object.keys(methods)
    .map((m) => '<option value="' + m + '">' + escape(methodName(m)) + '</option>')
    .join('');
  return (
    '<section class="panel" id="fpSection"><div class="panel-head"><h2>' +
    dt('fpTitle') +
    '</h2>' +
    needChip(st.need) +
    '</div><p>' +
    escape(fpLine(st) || dt('fp_none')) +
    '</p>' +
    (st.history.length
      ? '<ul class="fp-history">' +
        st.history
          .map((e) => '<li>' + escape(day(e.at) + ' · ' + methodName(e.method) + ' · ' + dt(e.kind === 'planned' ? 'fpPlan' : 'fpAdopted')) + '</li>')
          .join('') +
        '</ul>'
      : '') +
    '<div class="actions">' +
    action('fpListen', dt('fpRecord'), 'mic', 'secondary') +
    '</div><form id="fpForm" class="stock-form" data-person="' +
    escape(h.id) +
    '"><label>' +
    escape(dt('fpMethod')) +
    '<select name="method">' +
    options +
    '</select></label><label>' +
    escape(dt('fpKind')) +
    '<select name="kind"><option value="adopted">' +
    escape(dt('fpAdopted')) +
    '</option><option value="planned">' +
    escape(dt('fpPlan')) +
    '</option></select></label><button class="secondary" type="submit">' +
    escape(dt('stockSave')) +
    '</button></form></section>'
  );
}

async function save(entry) {
  const h = person(entry.person);
  const event = { id: newId(), worker: h.worker, at: new Date().toISOString(), confirmed: true, ...entry };
  await put(idkey('fp', event.id), event);
  await sync();
  toast(dt('fpSaved'));
  render();
}

// A spoken entry: read back and saved only after a yes.
export async function handleFpWords(words, fallbackPerson = null) {
  const lang = state.dictation;
  const parsed = parseFp(words);
  if (!parsed) return false;
  const who = parsed.person || fallbackPerson;
  if (!who) {
    toast(depthText(lang, 'fpUnclear'));
    speak(depthText(lang, 'fpUnclear'), lang);
    return true;
  }
  const question = depthText(lang, 'fpConfirm', {
    name: label(person(who)),
    method: methodName(parsed.method, lang),
    kind: depthText(lang, parsed.kind === 'planned' ? 'fpPlan' : 'fpAdopted'),
  });
  toast(question);
  await new Promise((done) => speak(question, lang, done));
  let answer = '';
  try {
    answer = await listenOnce();
  } catch {
    /* Silence: nothing is saved. */
  }
  if (saidYes(answer, lang)) await save({ person: who, method: parsed.method, kind: parsed.kind });
  return true;
}

export async function fpByVoice() {
  try {
    const words = await listenOnce();
    if (!(await handleFpWords(words, state.page === 'mother' ? state.activeMother : null))) toast(dt('fpUnclear'));
  } catch {
    toast(dt('fpUnclear'));
  }
}

document.addEventListener('submit', async (e) => {
  if (e.target.id !== 'fpForm') return;
  e.preventDefault();
  const f = e.target.elements;
  await save({ person: e.target.dataset.person, method: f.method.value, kind: f.kind.value });
});
