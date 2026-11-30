import { severityRank, highestSeverity, rules } from '../rules.config.mjs';
import { stages } from '../referrals.mjs';
import { recordedBy } from './home.mjs';
import { workers, households, offsetDate, dateKey } from '../register.mjs';
import { ui, escape, state, action, person, translations, why } from '../state.mjs';
import { heading, pendingPanel, panel, option, rows, workerVisits, due } from './home.mjs';
import { taskPanels, ct } from './care.mjs';
import { womenList } from './mother.mjs';
import { fpList } from './fp.mjs';
import { cbacList } from './cbac.mjs';
import { childrenList } from './growth.mjs';
import { analyticsView } from './analytics.mjs';
import { depthText } from '../i18n/depth.mjs';
import { reasons } from '../register.mjs';

function register() {
  const options = [
    ['', ui('allVisits')],
    ['flag', ui('forReview')],
    ['pending', ui('onDevice')],
  ];
  const women = (state.registerView || 'women') === 'women';
  const tab = (view, text) =>
    '<button type="button" role="tab" data-act="registerView" data-view="' +
    view +
    '" aria-selected="' +
    ((state.registerView || 'women') === view) +
    '">' +
    escape(text) +
    '</button>';
  const tabs =
    '<div class="seg" role="tablist">' +
    tab('women', depthText(state.language, 'women')) +
    tab('visits', depthText(state.language, 'visitsTab')) +
    tab('fp', depthText(state.language, 'fpTab')) +
    tab('cbac', depthText(state.language, 'cbacTab')) +
    tab('children', depthText(state.language, 'childrenTab')) +
    '</div>';
  if (state.registerView === 'children')
    return (
      heading(ui('visitRegister'), ui('confirmedEntriesFromYourHouseholdVisits')) +
      tabs +
      panel(
        depthText(state.language, 'childrenTitle'),
        '<p class="sub">' +
          escape(depthText(state.language, 'childrenHint')) +
          '</p><div class="filters"><input id="search" aria-label="' +
          escape(depthText(state.language, 'searchWomen')) +
          '" placeholder="' +
          escape(depthText(state.language, 'searchWomen')) +
          '" value="' +
          escape(state.search) +
          '"></div><div id="rowlist">' +
          childrenList() +
          '</div>',
        action('growthListen', depthText(state.language, 'recordWeight'), 'mic', 'rowlink'),
      )
    );
  if (state.registerView === 'fp')
    return (
      heading(ui('visitRegister'), ui('confirmedEntriesFromYourHouseholdVisits')) +
      tabs +
      panel(
        depthText(state.language, 'fpTitle'),
        '<p class="sub">' +
          escape(depthText(state.language, 'fpHint')) +
          '</p><div class="filters"><input id="search" aria-label="' +
          escape(depthText(state.language, 'searchWomen')) +
          '" placeholder="' +
          escape(depthText(state.language, 'searchWomen')) +
          '" value="' +
          escape(state.search) +
          '"></div><div id="rowlist">' +
          fpList() +
          '</div>',
        action('fpListen', depthText(state.language, 'fpRecord'), 'mic', 'rowlink'),
      )
    );
  if (state.registerView === 'cbac')
    return (
      heading(ui('visitRegister'), ui('confirmedEntriesFromYourHouseholdVisits')) +
      tabs +
      panel(
        depthText(state.language, 'cbacTitle'),
        '<p class="sub">' +
          escape(depthText(state.language, 'cbacHint')) +
          '</p><div class="filters"><input id="search" aria-label="' +
          escape(depthText(state.language, 'searchWomen')) +
          '" placeholder="' +
          escape(depthText(state.language, 'searchWomen')) +
          '" value="' +
          escape(state.search) +
          '"></div><div id="rowlist">' +
          cbacList() +
          '</div>',
        action('cbacListen', depthText(state.language, 'cbacRecord'), 'mic', 'rowlink') +
          action('ncdCsv', depthText(state.language, 'ncdExport'), 'download', 'rowlink'),
      )
    );
  if (women)
    return (
      heading(ui('visitRegister'), ui('confirmedEntriesFromYourHouseholdVisits')) +
      tabs +
      pendingPanel() +
      panel(
        depthText(state.language, 'women'),
        '<div class="filters"><input id="search" aria-label="' +
          escape(depthText(state.language, 'searchWomen')) +
          '" placeholder="' +
          escape(depthText(state.language, 'searchWomen')) +
          '" value="' +
          escape(state.search) +
          '"></div><p class="sub">' +
          escape(depthText(state.language, 'sortRisk')) +
          '</p><div id="rowlist">' +
          womenList() +
          '</div>',
      )
    );
  return (
    heading(ui('visitRegister'), ui('confirmedEntriesFromYourHouseholdVisits')) +
    tabs +
    pendingPanel() +
    panel(
      ui('yourRecords'),
      '<div class="filters"><input id="search" aria-label="' +
        escape(ui('searchHouseholds')) +
        '" placeholder="' +
        ui('searchByHouseholdName') +
        '" value="' +
        escape(state.search) +
        '"><select id="listFilter" aria-label="' +
        escape(ui('visitFilter')) +
        '">' +
        options.map(([k, v]) => option(k, v, state.listFilter)).join('') +
        '</select></div><div id="rowlist">' +
        filteredRows() +
        '</div>',
      action('csv', ui('exportCsv'), 'download', 'rowlink'),
    )
  );
}
function filteredRows() {
  if (state.page === 'visits' && (state.registerView || 'women') === 'women') return womenList();
  if (state.page === 'visits' && state.registerView === 'fp') return fpList();
  if (state.page === 'visits' && state.registerView === 'cbac') return cbacList();
  if (state.page === 'visits' && state.registerView === 'children') return childrenList();
  return rows(
    workerVisits().filter((v) => {
      const p = person(v.person);
      return (
        (!state.search ||
          (p.name + ' ' + p.hi).toLowerCase().includes(state.search.toLowerCase())) &&
        (!state.listFilter ||
          (state.listFilter === 'flag' ? reasons(v).length && !v.reviewed : v.pending))
      );
    }),
  );
}
function follow() {
  return (
    heading(ui('followUps'), ui('householdsWithARecordedReturnDateEntriesNeedingReview')) +
    taskPanels() + panel(
      ui('visitPlan'),
      '<select id="dateFilter" aria-label="' +
        escape(ui('followUpDate')) +
        '">' +
        option('today', ui('dueThroughToday'), state.dateFilter) +
        option('tomorrow', ui('tomorrow'), state.dateFilter) +
        '</select>' +
        rows(due(state.dateFilter), 'follow'),
      action('readPlan', ui('readAloud'), 'sound', 'rowlink'),
    )
  );
}
function supervisor() {
  const view = state.supView || 'queue';
  const tab = (key, text) =>
    '<button type="button" role="tab" data-act="supView" data-view="' +
    key +
    '" aria-selected="' +
    (view === key) +
    '">' +
    escape(text) +
    '</button>';
  const tabs =
    '<div class="seg" role="tablist">' +
    tab('queue', depthText(state.language, 'queueTab')) +
    tab('analytics', depthText(state.language, 'analyticsTab')) +
    '</div>';
  if (view === 'analytics') return heading(ui('supervisorReview')) + tabs + analyticsView();
  const flags = state.visits.filter(
    (v) =>
      (!state.villageFilter || person(v.person).village === state.villageFilter) &&
      (!state.workerFilter || recordedBy(v) === state.workerFilter) &&
      (!state.referralFilter || (v.referral || 'noReferral') === state.referralFilter) &&
      reasons(v).length &&
      (state.reviewFilter === 'all' || (state.reviewFilter === 'done') === !!v.reviewed) &&
      (!state.reasonFilter || reasons(v).includes(state.reasonFilter)),
  );
  flags.sort(
    (a, b) =>
      severityRank[highestSeverity(a)] - severityRank[highestSeverity(b)] ||
      a.at.localeCompare(b.at),
  );
  const select = (key, title, options) =>
    '<select id="' +
    key +
    '" aria-label="' +
    escape(ui(title)) +
    '">' +
    option('', ui(title), state[key]) +
    options.map(([val, text]) => option(val, text, state[key])).join('') +
    '</select>';
  const village = select(
    'villageFilter',
    'allVillages',
    [...new Set(households.map((p) => p.village))].map((s) => [s, s]),
  );
  const asha = select(
    'workerFilter',
    'allWorkers',
    workers.map((s) => [s, s]),
  );
  const status = select(
    'referralFilter',
    'allStatuses',
    ['noReferral', ...stages].map((k) => [k, ui(k)]),
  );
  const week = offsetDate(-((new Date().getDay() + 6) % 7));
  // One compact row per ASHA: this week's visits, open flags, and records still on her phone.
  const summary =
    '<div class="worker-summary">' +
    workers
      .map((worker) => {
        const visits = state.visits.filter((v) => recordedBy(v) === worker);
        const open = visits.filter((v) => reasons(v).length && !v.reviewed).length;
        const pending = visits.filter((v) => v.pending).length;
        const cell = (n, text, cls = '') =>
          '<span class="' + cls + '"><b>' + n + '</b>' + text + '</span>';
        return (
          '<div class="worker-row"><strong>' +
          escape(worker) +
          '</strong>' +
          cell(visits.filter((v) => dateKey(new Date(v.at)) >= week).length, ui('visitsWeek')) +
          cell(open, ui('flags'), open ? 'alert' : '') +
          cell(pending, ui('pendingSync')) +
          '</div>'
        );
      })
      .join('') +
    '</div>';
  return (
    heading(ui('supervisorReview')) +
    tabs +
    '<section class="panel anm-voice">' +
    action('anmVoice', ct('anmAsk'), 'mic', 'primary') +
    action('anmSummary', ct('anmSummary'), 'sound') +
    '<p class="sub" id="anmVoiceStatus" role="status" aria-live="polite">' +
    ct('anmHint') +
    '</p></section>' +
    panel(
      ui('flaggedVisits'),
      '<div class="filters">' +
        village +
        asha +
        status +
        '<select id="reviewFilter" aria-label="' +
        escape(ui('reviewStatus')) +
        '">' +
        [
          ['open', ui('awaitingReview')],
          ['done', ui('reviewed')],
          ['all', ui('allFlaggedVisits')],
        ]
          .map(([k, v]) => option(k, v, state.reviewFilter))
          .join('') +
        '</select><select id="reasonFilter" aria-label="' +
        escape(ui('reason')) +
        '">' +
        option('', ui('allReasons'), state.reasonFilter) +
        rules
          .map((r) => r.id)
          .map((k) => option(k, why(k), state.reasonFilter))
          .join('') +
        '</select></div>' +
        rows(flags, 'supervisor'),
      action('share', ui('pairADevice'), 'copy', 'rowlink') +
        action('csv', ui('exportCsv'), 'download', 'rowlink') +
        action('rch', ct('exportRch'), 'download', 'rowlink'),
    ) +
    panel(ui('workerSummary'), summary)
  );
}

export { filteredRows, register, follow, supervisor };
