import { childWeighings, growthStatus, parseWeighing, newbornChildren, wfaWeightAt } from '../growth.mjs';
import { depthText } from '../i18n/depth.mjs';
import { state, escape, label, person, dayText, idkey, toast } from '../state.mjs';
import { households, workers } from '../register.mjs';
import { speak } from '../audio.mjs';
import { listenOnce } from '../voice/one-shot.mjs';
import { saidYes } from '../tasks.mjs';
import { put } from '../storage.mjs';
import { sync } from '../sync.mjs';
import { newId } from '../identity.mjs';
import { icon } from '../icons.mjs';
import { render } from './frame.mjs';
import { lineChart } from './chart.mjs';

const dt = (key, values) => depthText(state.language, key, values);
const rank = { severe: 0, moderate: 1 };

export function allChildren() {
  return [...(state.growth || []).filter((g) => g.kind === 'child'), ...newbornChildren(households)];
}
export const childName = (c, lang = state.language) => (lang === 'hi' && c.hi ? c.hi : c.name);
const statusOf = (c) => growthStatus(c, childWeighings(c, state.growth || [], state.visits));

function chips(st) {
  return st.findings
    .map(
      (f) =>
        '<span class="sev ' +
        (f.severity === 'urgent' ? 'sev-urgent' : f.severity === 'review' ? 'sev-review' : 'sev-watch') +
        '">' +
        escape(dt(f.id)) +
        '</span>',
    )
    .join('');
}

// The under-five list: underweight children first.
export function childrenList() {
  const mine = allChildren().filter((c) => state.page === 'supervisor' || c.worker === (state.worker || workers[0]));
  const needle = (state.search || '').trim().toLowerCase();
  return (
    mine
      .map((c) => ({ c, st: statusOf(c), mother: person(c.mother) }))
      .filter(({ c, mother }) => !needle || [c.name, c.hi, mother?.name, mother?.village].join(' ').toLowerCase().includes(needle))
      .sort((a, b) => (rank[a.st.category] ?? 2) - (rank[b.st.category] ?? 2) || b.st.findings.length - a.st.findings.length)
      .map(
        ({ c, st, mother }) =>
          '<button class="visitrow" data-act="mother" data-id="' +
          escape(c.mother) +
          '" data-child="' +
          escape(c.id) +
          '"><span class="grow"><strong>' +
          escape(childName(c)) +
          '</strong><small>' +
          escape(
            dt('childAge', { n: Math.floor(st.months ?? 0) }) +
              ' · ' +
              dt('childOf', { name: mother ? label(mother) : '' }) +
              ' · ' +
              (st.last ? dt('lastWeight', { w: st.last.weight, date: dayText(st.last.at.slice(0, 10)) }) : dt('noWeight')),
          ) +
          '</small></span>' +
          chips(st) +
          icon('chev') +
          '</button>',
      )
      .join('') || '<p class="empty">—</p>'
  );
}

function growthChart(c, weighings) {
  const pts = weighings.map((w) => ({ x: Math.round(((Date.parse(w.at) - Date.parse(c.birthDate + 'T00:00:00Z')) / 86400000 / 30.4375) * 10) / 10, y: w.weight, at: dayText(w.at.slice(0, 10)) }));
  if (pts.length < 2) return '';
  const from = Math.max(0, Math.floor(Math.min(...pts.map((p) => p.x))) - 1);
  const to = Math.min(60, Math.ceil(Math.max(...pts.map((p) => p.x))) + 1);
  const curve = (z) =>
    Array.from({ length: to - from + 1 }, (_, i) => from + i).map((m) => ({ x: m, y: Math.round(wfaWeightAt(c.sex, m, z) * 10) / 10, at: '' }));
  return (
    '<figure class="trend-chart"><figcaption>' +
    escape(dt('growthChart')) +
    '</figcaption>' +
    lineChart(
      [
        { name: dt('childWeight'), color: 'var(--rose-600)', points: pts },
        { name: dt('sd2'), color: '#c07a1a', points: curve(-2), dashed: true },
        { name: dt('sd3'), color: 'var(--review)', points: curve(-3), dashed: true },
      ],
      { unit: 'kg', xLabel: dt('monthAxis') },
    ) +
    '</figure>'
  );
}

// The profile's children: status, growth chart and how to record a weight.
export function childrenSection(motherId) {
  const kids = allChildren().filter((c) => c.mother === motherId);
  if (!kids.length) return '';
  return (
    '<section class="panel" id="childrenSection"><div class="panel-head"><h2>' +
    dt('childrenTitle') +
    '</h2></div>' +
    kids
      .map((c) => {
        const weighings = childWeighings(c, state.growth || [], state.visits);
        const st = growthStatus(c, weighings);
        return (
          '<article class="child-card" id="child-' +
          escape(c.id) +
          '"><div class="preg-head"><div><p class="preg-week">' +
          escape(childName(c)) +
          '</p><p class="sub">' +
          escape(
            dt('childAge', { n: Math.floor(st.months ?? 0) }) +
              ' · ' +
              (st.last ? dt('lastWeight', { w: st.last.weight, date: dayText(st.last.at.slice(0, 10)) }) : dt('noWeight')) +
              (st.z != null ? ' · ' + dt('zScore', { z: st.z }) + ' · ' + dt('cat_' + st.category) : ''),
          ) +
          '</p></div>' +
          chips(st) +
          '</div>' +
          growthChart(c, weighings) +
          (c.newborn
            ? ''
            : '<form class="stock-form weigh-form" data-child="' +
              escape(c.id) +
              '"><label>' +
              escape(dt('weightKg')) +
              '<input name="weight" type="number" step="0.1" min="1" max="35" required inputmode="decimal"></label><button class="secondary" type="submit">' +
              escape(dt('stockSave')) +
              '</button><button type="button" class="secondary" data-act="growthListen">' +
              icon('mic') +
              escape(dt('recordWeight')) +
              '</button></form>') +
          '</article>'
        );
      })
      .join('') +
    '</section>'
  );
}

async function save(child, weight) {
  const event = { id: newId(), kind: 'weight', childId: child.id, worker: child.worker, weight, at: new Date().toISOString(), confirmed: true };
  await put(idkey('growth', event.id), event);
  await sync();
  toast(dt('weighSaved'));
  render();
}

// "Golu ka wazan saade aath kilo": read back and saved only after a yes.
export async function handleGrowthWords(words, motherId = null) {
  const lang = state.dictation;
  const children = allChildren().filter((c) => !c.newborn && (!motherId || c.mother === motherId));
  const parsed = parseWeighing(words, motherId && children.length === 1 ? children : allChildren().filter((c) => !c.newborn), lang);
  if (!parsed) return false;
  const child = allChildren().find((c) => c.id === (parsed.child || (children.length === 1 ? children[0].id : null)));
  if (!child || parsed.weight == null) {
    toast(depthText(lang, 'weighUnclear'));
    speak(depthText(lang, 'weighUnclear'), lang);
    return true;
  }
  const question = depthText(lang, 'weighConfirm', { name: childName(child, lang), w: parsed.weight });
  toast(question);
  await new Promise((done) => speak(question, lang, done));
  let answer = '';
  try {
    answer = await listenOnce();
  } catch {
    /* Silence: nothing is saved. */
  }
  if (saidYes(answer, lang)) await save(child, parsed.weight);
  return true;
}

export async function growthByVoice() {
  try {
    const words = await listenOnce();
    if (!(await handleGrowthWords(words, state.page === 'mother' ? state.activeMother : null))) toast(dt('weighUnclear'));
  } catch {
    toast(dt('weighUnclear'));
  }
}

document.addEventListener('submit', async (e) => {
  if (!e.target.classList?.contains('weigh-form')) return;
  e.preventDefault();
  const child = allChildren().find((c) => c.id === e.target.dataset.child);
  const weight = Number(e.target.elements.weight.value);
  if (child && weight >= 1 && weight <= 35) await save(child, Math.round(weight * 10) / 10);
});
