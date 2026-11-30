import { briefingParts, briefingText, briefingKey } from '../briefing.mjs';
import { careText } from '../i18n/care.mjs';
import { state, escape, action, label, person, ui } from '../state.mjs';
import { workers, households } from '../register.mjs';
import { ncdActions, adults } from '../cbac.mjs';
import { depthText } from '../i18n/depth.mjs';
import { speak } from '../audio.mjs';
import { workerVisits } from './home.mjs';
import { icon } from '../icons.mjs';

const ct = (key) => careText(state.language, key);
const worker = () => state.worker || workers[0];
const nameOf = (v) => label(v.home || person(v.person));
const ncdFor = () =>
  ncdActions(state.cbac || [], adults(state.cbac || [], households).filter((h) => h.worker === worker())).map(({ h, st }) => ({ person: h.id, need: st.need, home: h }));

export function briefingCard({ visitsToday = 0, awaitingReview = 0 } = {}) {
  const parts = briefingParts(workerVisits(), new Date(), ncdFor());
  const tile = (n, text, cls = '') =>
    '<div class="today-tile ' + cls + '"><strong>' + n + '</strong><small>' + text + '</small></div>';
  const first = [...parts.urgent, ...parts.overdue].slice(0, 3);
  return (
    '<section class="panel today-card"><div class="panel-head"><h2>' +
    ct('briefTitle') +
    '</h2>' +
    action('briefing', ct('briefHear'), 'play', 'secondary') +
    '</div><div class="today-tiles">' +
    tile(parts.urgent.length, ct('briefUrgentCount'), parts.urgent.length ? 'alert' : '') +
    tile(parts.overdue.length, ct('overdue'), parts.overdue.length ? 'alert' : '') +
    tile(parts.tasks.length + parts.homes.length, ct('briefDueCount')) +
    tile(visitsToday, ui('visitsToday')) +
    tile(awaitingReview, ui('awaitingReview')) +
    '</div>' +
    first
      .map(
        (v) =>
          '<button class="visitrow overdue-row" data-act="detail" data-id="' +
          escape(v.id) +
          '"><span class="grow"><strong>' +
          escape(nameOf(v)) +
          '</strong><small>' +
          escape(v.followUp && !v.followUp.completedAt ? v.followUp.action : ct('contactNow')) +
          '</small></span>' +
          icon('chev') +
          '</button>',
      )
      .join('') +
    '<p class="sub hint">' +
    ct('briefHint') +
    '</p></section>'
  );
}

export function playBriefing() {
  const lang = state.dictation;
  const name = worker().split(' ')[0];
  localStorage.setItem(briefingKey(worker()), '1');
  speak(briefingText(briefingParts(workerVisits(), new Date(), ncdFor()), { name, lang, nameOf, needName: (n) => depthText(lang, 'ncdNeed_' + n) }), lang);
}

// Audio needs a user gesture, so the day's first tap on the home screen plays
// the briefing. Taps on buttons and fields are left alone.
export function briefOnFirstTap(event) {
  if (
    state.page !== 'home' ||
    state.stage ||
    document.querySelector('dialog[open]') ||
    localStorage.getItem(briefingKey(worker()))
  )
    return;
  if (
    event.target.closest?.(
      // Any control: the briefing's text shifts the page, which would move the
      // button out from under the finger before the click lands.
      'button, a, [data-act], input, select, textarea, summary, label',
    )
  )
    return;
  playBriefing();
}
