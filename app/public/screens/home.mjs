import { languagePack } from '../i18n/catalog.mjs';
import { demoWorkers } from '../demo-data.mjs';
import { priorityList } from '../planner.mjs';
import {
  person,
  state,
  escape,
  why,
  when,
  label,
  dayText,
  tag,
  ui,
  locale,
  action,
} from '../state.mjs';
import { workers, latestByPerson, reasons, households, dateKey } from '../register.mjs';
import { planDate } from '../screening.mjs';
import { icon } from '../icons.mjs';
import { briefingCard } from './briefing.mjs';
import { depthText } from '../i18n/depth.mjs';

const recordedBy = (v) => v.worker || person(v.person)?.worker || workers[0];
function workerVisits() {
  return state.visits.filter((v) => recordedBy(v) === (state.worker || workers[0]));
}
function due(period = 'today') {
  return priorityList(workerVisits(), period);
}
function avatar(p) {
  return (
    '<span class="avatar a' +
    (households.indexOf(p) % 4) +
    '">' +
    escape(
      p.name
        .split(' ')
        .map((w) => w[0])
        .join(''),
    ) +
    '</span>'
  );
}
function rows(list, kind = 'visit') {
  return list.length
    ? list
        .map((v) => {
          const p = person(v.person);
          const desc =
            kind === 'supervisor'
              ? reasons(v).map(why).join(' · ') + ' · ' + recordedBy(v) + ' · ' + p.village
              : kind === 'follow'
                ? (v.systolic ? 'BP ' + v.systolic + '/' + v.diastolic : '') + ' · ' + p.village
                : p.village + ' · ' + when(v.at);
          return (
            '<button class="visitrow" data-act="detail" data-id="' +
            v.id +
            '">' +
            avatar(p) +
            '<span class="grow"><strong>' +
            escape(label(p)) +
            '</strong><small>' +
            escape(desc) +
            '</small></span>' +
            (kind === 'follow' ? '<time>' + dayText(v.next) + '</time>' : tag(v)) +
            icon('chev') +
            '</button>'
          );
        })
        .join('')
    : '<p class="empty">' + ui('noVisitsMatchThisView') + '</p>';
}
function heading(title, subtitle = '', home = false) {
  return (
    '<div class="heading"><div>' +
    (home
      ? '<p class="date">' +
        icon('cal') +
        new Date().toLocaleDateString(locale(), {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
        }) +
        '</p>'
      : '') +
    '<h1>' +
    title +
    '</h1>' +
    (subtitle ? '<p class="sub">' + subtitle + '</p>' : '') +
    '</div></div>'
  );
}
function panel(title, body, link = '') {
  return (
    '<section class="panel"><div class="panel-head"><h2>' +
    title +
    '</h2>' +
    link +
    '</div>' +
    body +
    '</section>'
  );
}
function pendingPanel() {
  if (!state.recordings.length) return '';
  return panel(
    ui('savedRecordings'),
    state.recordings
      .map(
        (r) =>
          '<div class="visitrow"><span class="cardicon">' +
          icon('mic') +
          '</span><span class="grow"><strong>' +
          ui('voiceNote') +
          '</strong><small>' +
          when(r.at) +
          ' · ' +
          (r.text
            ? ui('readyToCheck')
            : r.needsRetry
              ? ui('needsAnotherTry')
              : ui('waitingForTranscription')) +
          '</small></span><button class="rowlink" data-act="resume" data-id="' +
          r.id +
          '">' +
          ui('open') +
          '</button></div>',
      )
      .join(''),
  );
}
function home() {
  const worker = demoWorkers.find((w) => w.name === state.worker) || demoWorkers[0];
  const mine = workerVisits(),
    today = mine.filter((v) => dateKey(new Date(v.at)) === dateKey()),
    flagged = mine.filter((v) => reasons(v).length && !v.reviewed);
  const wave = Array.from({ length: 86 }, (_, i) => {
    const amp = 0.28 + 0.72 * Math.pow(Math.sin(i * 0.061 + 0.45), 2);
    return (
      '<i style="height:' +
      Math.round(4 + amp * (20 + 110 * Math.abs(Math.sin(i * 1.07) * Math.cos(i * 0.19)))) +
      'px"></i>'
    );
  }).join('');
  return (
    heading(
      escape(worker.name === workers[0] ? ui('namasteSunita') : worker.native),
      escape(worker.villages.join(' · ') + ' · ' + worker.state),
      true,
    ) +
    '<section class="hero"><div class="hero-copy"><h2>' +
    ui('recordAHomeVisit') +
    '</h2><p>' +
    ui('sayTheNameAndVisitDetailsListenBackCorrect') +
    '</p><div class="hero-actions">' +
    action('record', ui('startRecording'), 'mic', 'primary') +
    (state.providers?.gemini
      ? action('live', languagePack(state.language).code === 'hi' ? 'साथी से बात करें · Live' : 'Talk to Saathi · Live', 'sound', 'textbtn live-btn')
      : '') +
    action('interview', depthText(state.language, 'ivStart'), 'book', 'textbtn') +
    action('voiceNote', depthText(state.language, 'voiceNote'), 'mic', 'textbtn') +
    '<input type="file" id="voiceNoteFile" hidden accept="audio/*,.opus,.ogg,.oga,.m4a,.mp3,.aac,.wav,.webm">' +
    action('example', ui('tryASample'), 'play', 'textbtn') +
    '</div></div><div class="soundprint" aria-hidden="true">' +
    wave +
    '</div></section>' +
    briefingCard({ visitsToday: today.length, awaitingReview: flagged.length }) +
    '<div class="quick-actions">' +
    action('registerWoman', ui('registerWoman'), 'heart', 'quick') +
    action('earnings', ui('incentives'), 'book', 'quick') +
    action('ask', depthText(state.language, 'askTitle'), 'help', 'quick') +
    action('stock', depthText(state.language, 'stockTitle'), 'book', 'quick') +
    '</div>' +
    pendingPanel() +
    '<div class="columns">' +
    panel(
      ui('recentVisits'),
      rows(mine.slice(0, 4)),
      action('visits', ui('viewAll'), 'arrow', 'rowlink'),
    ) +
    '<div class="rightpanel">' +
    panel(
      ui('nextFollowUps'),
      '<p class="date">' +
        icon('pin') +
        escape(worker.villages.join(' · ')) +
        '</p>' +
        rows(due().slice(0, 3), 'follow') +
        action('follow', ui('openFollowUps'), 'arrow', 'rowlink'),
    ) +
    '</div></div>' +
    '<details class="demo-controls"><summary>' +
    icon('play') +
    ui('demoTour') +
    ' · ' +
    ui('selectWorker') +
    '</summary>' +
    action('demoTour', ui('demoTour'), 'play') +
    '<label>' +
    ui('selectWorker') +
    '<select id="demoWorker">' +
    demoWorkers.map((w) => option(w.name, w.native + ' · ' + w.state, worker.name)).join('') +
    '</select></label></details>'
  );
}
const option = (value, text, selected) =>
  '<option value="' +
  escape(value) +
  '"' +
  (selected === value ? ' selected' : '') +
  '>' +
  escape(text) +
  '</option>';

export { heading, pendingPanel, panel, option, rows, workerVisits, due, home, recordedBy };
