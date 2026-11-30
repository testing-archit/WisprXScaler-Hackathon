import {
  evaluateVisit,
  assignedTasks,
  unresolvedUrgent,
  planDate,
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
  idkey,
  $,
} from '../state.mjs';
import { panel, rows, workerVisits } from './home.mjs';
import { api, sync } from '../sync.mjs';
import { put } from '../storage.mjs';
import { speak } from '../audio.mjs';
import { listenOnce } from '../voice/one-shot.mjs';
import { saidYes } from '../tasks.mjs';
import { parseTask, parseDue } from '../task-voice.mjs';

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
        ? '<p>' +
          ct('completed') +
          ' · ' +
          when(task.completedAt) +
          (visit.taskPending ? ' · ' + ct('taskLocal') : '') +
          '</p>'
        : state.page !== 'supervisor'
          ? action('completeTask', ct('done'), 'check')
          : '') +
      '</section>';
  } else if (state.page === 'supervisor' && visit.reviewed) {
    html +=
      '<form class="task-form" id="assignTask">' +
      action('speakTask', ct('speakTask'), 'mic') +
      '<p class="sub" id="taskVoiceStatus" role="status" aria-live="polite">' +
      ct('speakTaskHint') +
      '</p><label>' +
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
                '<button class="visitrow' +
                (v.followUp.due < planDate() ? ' overdue-row' : '') +
                '" data-act="detail" data-id="' +
                escape(v.id) +
                '"><span class="grow"><strong>' +
                escape(label(person(v.person))) +
                '</strong><small>' +
                escape(v.followUp.action) +
                '</small></span><time>' +
                (v.followUp.due < planDate() ? ct('overdue') + ' · ' : '') +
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
  if (complete) {
    // Saved on the device first, so closing a task works without a network.
    await put(idkey('taskDone', id), { id, at: new Date().toISOString() });
    await sync();
    return;
  }
  const data = Object.fromEntries(new FormData($('assignTask')));
  await api('follow-up?id=' + encodeURIComponent(id), {
    method: 'POST',
    body: JSON.stringify(data),
  });
  await sync();
}

// The ANM speaks the action and when it is due, hears it back and confirms.
// Nothing is assigned until she says yes or presses Assign.
export async function speakTask() {
  const form = $('assignTask');
  if (!form) return;
  const id = state.activeVisit,
    lang = state.language;
  const status = (key) => ($('taskVoiceStatus').textContent = ct(key));
  const say = (text) => new Promise((done) => speak(text, lang, done));
  const still = () => state.activeVisit === id && $('assignTask') === form;
  status('listeningTask');
  let { action, due } = parseTask(await listenOnce());
  if (!still()) return;
  if (!action) {
    status('taskUnclear');
    await say(ct('taskUnclear'));
    return;
  }
  form.elements.action.value = action;
  if (!due) {
    status('askDue');
    await say(ct('askDue'));
    if (!still()) return;
    due = parseDue(await listenOnce()).due;
    if (!still()) return;
  }
  if (!due) {
    status('dueUnclear');
    await say(ct('dueUnclear'));
    return;
  }
  form.elements.due.value = due;
  status('confirmAssign');
  await say(ct('action') + ': ' + action + '. ' + ct('due') + ': ' + dayText(due) + '. ' + ct('confirmAssign'));
  if (!still()) return;
  const answer = await listenOnce();
  if (!still()) return;
  // The submit handler expects the Assign button as the submitter.
  if (saidYes(answer, lang)) form.requestSubmit(form.querySelector('[type=submit]'));
  else status('taskNotAssigned');
}

