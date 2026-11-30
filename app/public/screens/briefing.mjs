import { briefingParts, briefingText, briefingKey } from '../briefing.mjs';
import { careText } from '../i18n/care.mjs';
import { state, escape, action, label, person } from '../state.mjs';
import { workers } from '../register.mjs';
import { speak } from '../audio.mjs';
import { panel, workerVisits } from './home.mjs';
import { icon } from '../icons.mjs';

const ct = (key) => careText(state.language, key);
const worker = () => state.worker || workers[0];
const nameOf = (v) => label(person(v.person));

export function briefingCard() {
  const parts = briefingParts(workerVisits());
  const count = (n, key, cls) =>
    '<div class="metric ' + cls + '"><span><strong>' + n + '</strong><small>' + ct(key) + '</small></span></div>';
  const first = [...parts.urgent, ...parts.overdue].slice(0, 3);
  return panel(
    ct('briefTitle'),
    '<div class="metrics brief-counts">' +
      count(parts.urgent.length, 'briefUrgentCount', parts.urgent.length ? 'alert' : '') +
      count(parts.overdue.length, 'overdue', parts.overdue.length ? 'alert' : '') +
      count(parts.tasks.length + parts.homes.length, 'briefDueCount', '') +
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
      '<p class="sub">' +
      ct('briefHint') +
      '</p>',
    action('briefing', ct('briefHear'), 'play', 'rowlink'),
  );
}

export function playBriefing() {
  const lang = state.dictation;
  const name = worker().split(' ')[0];
  localStorage.setItem(briefingKey(worker()), '1');
  speak(briefingText(briefingParts(workerVisits()), { name, lang, nameOf }), lang);
}

// Audio needs a user gesture, so the day's first tap on the home screen plays
// the briefing. Taps that start recording are left alone.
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
      '[data-act="record"], [data-act="example"], [data-act="briefing"], input, select, textarea',
    )
  )
    return;
  playBriefing();
}
