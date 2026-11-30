import { showTranslation } from './translation.mjs';
import { caseAudio } from './case-audio.mjs';
import { ruleLabel } from '../rules.config.mjs';
import { extraLabel, extraDisplay, scheduleHtml } from './visit-type.mjs';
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
import { rchHeaders, rchRows } from '../rch-export.mjs';
import { depthText } from '../i18n/depth.mjs';

function detail(id) {
  const v = state.visits.find((v) => v.id === id);
  if (!v) return;
  state.activeVisit = id;
  const p = person(v.person),
    labels = uiField();
  const data = [
    [ui('visitType'), ui(v.type || 'anc')],
    ...Object.entries(v.extra || {}).map(([k, val]) => [extraLabel(k), extraDisplay(k, val)]),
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
      // Why it matters and what to do come first; the record and contact details follow.
      screeningCard(v, true) +
      flagsHtml(reasons(v)) +
      '<div class="actions case-actions">' +
      (state.page === 'supervisor' && reasons(v).length && !v.reviewed
        ? action('markReviewed', ui('acknowledge'), 'check', 'primary')
        : '') +
      (state.page !== 'supervisor' && reasons(v).length
        ? action('alertAnm', ct('alertAnm'), 'team', 'primary')
        : '') +
      (state.page !== 'supervisor'
        ? '<button type="button" class="secondary" data-act="counsel" data-id="' +
          escape(v.person) +
          '">' +
          escape(depthText(state.language, 'counsel')) +
          '</button>'
        : '') +
      (reasons(v).length ? action('referral', ui('referralSlip'), 'book') : '') +
      action('readDetail', ui('readBack'), 'sound') +
      '<button type="button" class="secondary" data-act="mother" data-id="' +
      escape(v.person) +
      '">' +
      escape(depthText(state.language, 'openProfile')) +
      '</button>' +
      '</div>' +
      handover(v, reasons(v).length) +
      '<div class="snapshot fieldgrid">' +
      data
        .map(
          ([k, val]) =>
            '<div class="field">' + escape(k) + '<b>' + escape(val || '—') + '</b></div>',
        )
        .join('') +
      '</div>' +
      scheduleHtml(v) +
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
      (state.page === 'supervisor'
        ? '<section class="contact-block"><div id="caseAudio"></div><label>' +
          ui('callWorker') +
          ' · ' +
          escape(recordedBy(v)) +
          '<input type="tel" id="workerPhone" autocomplete="tel"></label><a id="callWorker"></a></section>'
        : ''),
    'detail',
  );
  if (state.page === 'supervisor') {
    caseAudio(v);
    void showTranslation(v);
    const key = 'saathi-contact-' + recordedBy(v),
      input = document.getElementById('workerPhone'),
      link = document.getElementById('callWorker');
    input.value = localStorage.getItem(key) || '';
    function update() {
      const phone = input.value.replace(/[ -]/g, '');
      link.textContent = '';
      link.removeAttribute('href');
      if (/^\+?[0-9]{3,15}$/.test(phone)) {
        link.href = 'tel:' + phone;
        link.textContent = ui('callWorker');
      }
    }
    input.oninput = () => {
      localStorage.setItem(key, input.value);
      update();
    };
    update();
  }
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
    'LMP',
    'EDD',
    'ANC age',
    'Td injection',
    'Ultrasound',
    'Visit type',
    'Referral status',
  ];
  const data = (state.page === 'supervisor' ? state.visits : workerVisits()).map((v) => {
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
        .map((k) => ruleLabel(k, 'en'))
        .join(', '),
      p.lmp,
      p.edd,
      v.age,
      v.extra?.td,
      v.extra?.ultrasound,
      v.type || 'anc',
      v.referral,
    ];
  });
  saveCSV([headers, ...data], 'asha-visit-register-' + dateKey() + '.csv');
}
function downloadRCH() {
  const visits = state.page === 'supervisor' ? state.visits : workerVisits();
  saveCSV(
    [rchHeaders, ...rchRows(visits, person, recordedBy, why)],
    'rch-anc-entry-' + dateKey() + '.csv',
  );
}
function saveCSV(rows, filename) {
  const csv = rows
    .map((r) =>
      r
        .map(
          (x) =>
            '"' +
            String(x ?? '')
              .replace(/^[=+@-]/, (c) => "'" + c)
              .replaceAll('"', '""') +
            '"',
        )
        .join(','),
    )
    .join('\r\n');
  const url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export { readPlan, detail, downloadCSV, downloadRCH, saveCSV };
