import {
  state,
  person,
  ui,
  why,
  escape,
  label,
  when,
  action,
  summary,
  translations,
} from '../state.mjs';
import { screeningCard, handover, ct } from './care.mjs';
import { assignedTasks, unresolvedUrgent } from '../screening.mjs';
import { uiField, flagsHtml } from './visit.mjs';
import { sheet } from './frame.mjs';
import { recordedBy, due, workerVisits } from './home.mjs';
import { reasons, signs, dateKey } from '../register.mjs';
import { translated } from '../i18n/catalog.mjs';
import { speak } from '../audio.mjs';

function detail(id) {
  const v = state.visits.find((v) => v.id === id);
  if (!v) return;
  state.activeVisit = id;
  const p = person(v.person),
    labels = uiField();
  const data = [
    ...Object.entries(labels).map(([k, l]) => [l, v[k] ?? '—']),
    [ui('ironTablets'), v.iron == null ? '—' : v.iron ? ui('taking') : ui('notTaking')],
    [ui('reportedSignsAndHistory'), v.symptoms.map((s) => why(s)).join(', ') || '—'],
  ];
  sheet(
    escape(label(p)),
    '<p class="sub">' +
      escape(recordedBy(v)) +
      ' · ' +
      escape(p.village) +
      ' · ' +
      when(v.at) +
      (v.engine ? ' · ' + (v.engine === 'Practice transcript' ? ct('fixtureSource') : escape(v.engine)) : '') +
      '</p>' +
      (v.transcript
        ? '<h3>' +
          ui('original') +
          '</h3><blockquote>' +
          escape(v.transcript) +
          '</blockquote><p id="translatedText"></p>' +
          (state.providers.sarvam && state.page === 'supervisor' && v.language !== state.language
            ? action('translate', ui('translation'))
            : '')
        : '') +
      screeningCard(v, true) + handover(v, reasons(v).length) + flagsHtml(reasons(v)) +
      '<div class="snapshot fieldgrid">' +
      data
        .map(
          ([k, val]) =>
            '<div class="field">' + escape(k) + '<b>' + escape(val || '—') + '</b></div>',
        )
        .join('') +
      '</div><div class="actions">' +
      action('readDetail', ui('readBack'), 'sound') +
      (state.page === 'supervisor' && reasons(v).length && !v.reviewed
        ? action('markReviewed', ui('markReviewed'), 'check', 'primary')
        : '') +
      '</div>',
    'detail',
  );
}
function readPlan() {
  const list = due(state.dateFilter),
    prefix = translated(state.dictation, 'visitPlan') + '. ';
  speak(
    [ ...unresolvedUrgent(workerVisits()).map((v) => label(person(v.person)) + '. ' + ct('contactNow')),
      ...assignedTasks(workerVisits(), state.dateFilter).map((v) =>
        label(person(v.person)) + '. ' + v.followUp.action + '. ' + v.followUp.due),
    ].join('. ') + ' ' + prefix +
      (list.length
        ? list.map((v) => summary(v, state.dictation)).join(' ')
        : translated(state.dictation, 'noVisits')),
    state.dictation,
  );
}
function downloadCSV() {
  const headers = [
    'Household',
    'Village',
    'ASHA',
    'Visit time',
    'Pregnancy month',
    'BP upper',
    'BP lower',
    'Hb g/dL',
    'Weight kg',
    'Iron tablets',
    'Symptoms',
    'Next visit',
    'Review reasons',
  ];
  const data = workerVisits().map((v) => {
    const p = person(v.person);
    return [
      p.name,
      p.village,
      recordedBy(v),
      v.at,
      v.month,
      v.systolic,
      v.diastolic,
      v.hb,
      v.weight,
      v.iron == null ? '' : v.iron ? 'Yes' : 'No',
      v.symptoms.map(why).join(', '),
      v.next,
      reasons(v)
        .map((k) => translations[k] ? translated('en', translations[k]) : why(k))
        .join(', '),
    ];
  });
  const csv = [headers, ...data]
    .map((r) => r.map((x) => '"' + String(x ?? '').replaceAll('"', '""') + '"').join(','))
    .join('\r\n');
  const url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'asha-visit-register-' + dateKey() + '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export { readPlan, detail, downloadCSV };
