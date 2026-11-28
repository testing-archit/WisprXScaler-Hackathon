import { ui, escape, state, action, person, translations, why } from '../state.mjs';
import { heading, pendingPanel, panel, option, rows, workerVisits, due } from './home.mjs';
import { taskPanels } from './care.mjs';
import { priorityOf } from '../screening.mjs';
import { signs, reasons } from '../register.mjs';

function register() {
  const options = [
    ['', ui('allVisits')],
    ['flag', ui('forReview')],
    ['pending', ui('onDevice')],
  ];
  return (
    heading(ui('visitRegister'), ui('confirmedEntriesFromYourHouseholdVisits')) +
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
  const flags = state.visits.filter(
    (v) =>
      !v.pending &&
      reasons(v).length &&
      (state.reviewFilter === 'all' || (state.reviewFilter === 'done') === !!v.reviewed) &&
      (!state.reasonFilter || reasons(v).includes(state.reasonFilter)),
  ).sort((a, b) => priorityOf(a) - priorityOf(b) || a.at.localeCompare(b.at));
  return (
    heading(ui('supervisorReview'), ui('anmReviewQueueAcrossThreeVillagesOpenAnEntry')) +
    panel(
      ui('flaggedVisits'),
      '<div class="filters"><select id="reviewFilter" aria-label="' +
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
        Object.keys({ ...translations, ...signs })
          .filter((k) => k !== 'swelling')
          .map((k) => option(k, why(k), state.reasonFilter))
          .join('') +
        '</select></div>' +
        rows(flags, 'supervisor'),
      action('share', ui('pairADevice'), 'copy', 'rowlink'),
    )
  );
}

export { filteredRows, register, follow, supervisor };
