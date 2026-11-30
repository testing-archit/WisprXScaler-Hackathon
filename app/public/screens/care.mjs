import {
  evaluateVisit,
  assignedTasks,
  unresolvedUrgent,
} from '../screening.mjs';
import { careText } from '../i18n/care.mjs';
import {
  state,
  escape,
  action,
  ui,
  label,
  person,
  dayText,
  when,
  $,
} from '../state.mjs';
import { panel, rows, workerVisits } from './home.mjs';
import { api, sync } from '../sync.mjs';

export const ct = (key) => careText(state.language, key);

export function screeningCard(visit, confirmed) {
  const assessment = visit.evaluation || evaluateVisit(visit);
  const register = assessment.registerFlags || [];
  const actions = [
    ...(assessment.highestSeverity === 'urgent' ? ['contactNow'] : []),
    ...assessment.triggers.map((t) => t.actionKey),
    ...(register.some((f) => f.severity === 'prompt_review') ? ['registerReview'] : []),
  ];
  const unique = [...new Set(actions)];
  return (
    '<section class="screening-card ' +
    (assessment.highestSeverity === 'urgent' ? 'urgent' : '') +
    '" aria-live="polite"><h3>' +
    ct(confirmed ? 'confirmed' : 'preview') +
    ' <small>' +
    escape(assessment.rulePackId) +
    '</small></h3><ul>' +
    unique.map((k) => '<li>' + ct(k) + '</li>').join('') +
    '</ul></section>'
  );
}

export function handover(visit, flagged) {
  const task = visit.followUp;
  let html = '';
  if (flagged || visit.pending) {
    const status = visit.pending
      ? 'deliveryLocal'
      : visit.reviewed
        ? 'deliveryAck'
        : 'deliveryInbox';
    html += '<p class="notice">' + ct(status) + '</p>';
  }
  if (task) {
    html +=
      '<section class="task-form"><h3>' +
      ct('action') +
      '</h3><p>' +
      escape(task.action) +
      '</p><p>' +
      ct('due') +
      ' · ' +
      dayText(task.due) +
      '</p>' +
      (task.completedAt
        ? '<p>' + ct('completed') + ' · ' + when(task.completedAt) + '</p>'
        : state.page !== 'supervisor'
          ? action('completeTask', ct('done'), 'check')
          : '') +
      '</section>';
  } else if (state.page === 'supervisor' && visit.reviewed) {
    html +=
      '<form class="task-form" id="assignTask"><label>' +
      ct('action') +
      '<textarea name="action" required maxlength="280" rows="2"></textarea></label><label>' +
      ct('due') +
      '<input name="due" required type="date"></label>' +
      '<button class="primary" type="submit">' +
      ct('assign') +
      '</button></form>';
  }
  return html;
}

export function taskPanels() {
  const visits = workerVisits();
  const urgent = unresolvedUrgent(visits);
  const tasks = assignedTasks(visits, state.dateFilter);
  return (
    (state.connected ? '' : '<p class="notice">' + ct('offlinePlan') + '</p>') +
    (urgent.length ? panel(ct('urgent'), rows(urgent)) : '') +
    panel(
      ct('plan'),
      '<p class="sub">' +
        ct('voiceTaskHint') +
        '</p>' +
        (tasks.length
        ? tasks
            .map(
              (v) =>
                '<button class="visitrow" data-act="detail" data-id="' +
                escape(v.id) +
                '"><span class="grow"><strong>' +
                escape(label(person(v.person))) +
                '</strong><small>' +
                escape(v.followUp.action) +
                '</small></span><time>' +
                dayText(v.followUp.due) +
                '</time></button>',
            )
            .join('')
        : '<p class="empty">' + ui('noVisitsMatchThisView') + '</p>'),
    )
  );
}

export async function updateTask(complete) {
  const id = state.activeVisit;
  const data = complete
    ? undefined
    : Object.fromEntries(new FormData($('assignTask')));
  await api(
    'follow-up' +
      (complete ? '/complete' : '') +
      '?id=' +
      encodeURIComponent(id),
    {
      method: 'POST',
      body: data && JSON.stringify(data),
    },
  );
  await sync();
}
