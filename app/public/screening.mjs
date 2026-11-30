import { findFlags } from './rules.config.mjs';

// Synthetic screening fixtures from section 8 of the hackathon specification.
const urgentSigns = [
  'seizures',
  'headache',
  'vision',
  'breathless',
  'heavyBleeding',
  'severeUpperPain',
];
const levels = [
  'urgent',
  'prompt_review',
  'routine_followup',
  'incomplete',
  'no_trigger_observed',
];

const registerLevel = {
  urgent: 'urgent',
  review: 'prompt_review',
  watch: 'routine_followup',
};

export function evaluateVisit(visit) {
  const triggers = [];
  function trigger(ruleId, severity, evidencePaths, actionKey) {
    triggers.push({ ruleId, severity, evidencePaths, actionKey });
  }
  const signs = visit.symptoms || [];
  const bpAt = (upper, lower) =>
    ['systolic', 'diastolic'].filter(
      (key, i) => visit[key] >= [upper, lower][i],
    );
  const severe = bpAt(160, 110);
  const elevated = bpAt(140, 90);
  if (severe.length) trigger('D01', 'urgent', severe, 'contactNow');
  else if (elevated.length)
    trigger('D02', 'prompt_review', elevated, 'reviewBP');
  const present = urgentSigns.filter((s) => signs.includes(s));
  if (present.length)
    trigger(
      'D03',
      'urgent',
      present.map((s) => 'symptoms.' + s),
      'contactNow',
    );
  const swelling = signs.filter((s) =>
    ['facialSwelling', 'generalSwelling'].includes(s),
  );
  if (swelling.length && !triggers.some((t) => t.severity === 'urgent'))
    trigger(
      'D04',
      'prompt_review',
      swelling.map((s) => 'symptoms.' + s),
      'checkSwelling',
    );
  if (visit.iron === false)
    trigger('D05', 'routine_followup', ['iron'], 'checkIron');

  const incompleteFields = [];
  if (visit.systolic == null || visit.diastolic == null)
    incompleteFields.push('bp');
  // The existing form records positive signs only. Silence is never evidence of absence.
  incompleteFields.push('dangerSignAssessment');
  trigger('D06', 'incomplete', incompleteFields, 'checkMissing');
  // The register rules drive the 108 screen and the ANM queue. Their severity is
  // carried here so the screening card never reports a lower level than they do.
  const registerFlags = findFlags(visit).map((r) => ({
    ruleId: r.id,
    severity: registerLevel[r.severity],
  }));
  return {
    rulePackId: 'demo-v1',
    rulePackVersion: '1.1',
    inputVisitVersionId: visit.id,
    highestSeverity: levels.find((level) =>
      [...triggers, ...registerFlags].some((t) => t.severity === level),
    ),
    incompleteFields,
    triggers,
    registerFlags,
  };
}

export function priorityOf(visit) {
  return levels.indexOf(
    (visit.evaluation || evaluateVisit(visit)).highestSeverity,
  );
}

export function planDate(offset = 0, now = new Date()) {
  const date = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const part = (key) => Number(date.find((p) => p.type === key).value);
  return new Date(
    Date.UTC(part('year'), part('month') - 1, part('day') + offset),
  )
    .toISOString()
    .slice(0, 10);
}

export function assignedTasks(visits, period, now = new Date()) {
  const day = planDate(period === 'tomorrow' ? 1 : 0, now);
  return visits
    .filter((v) => {
      const task = v.followUp;
      return (
        task &&
        !task.completedAt &&
        (period === 'tomorrow' ? task.due === day : task.due <= day)
      );
    })
    .sort(
      (a, b) =>
        priorityOf(a) - priorityOf(b) ||
        a.followUp.due.localeCompare(b.followUp.due) ||
        a.id.localeCompare(b.id),
    );
}

export function unresolvedUrgent(visits) {
  return visits
    .filter((v) => priorityOf(v) === 0 && !v.reviewed)
    .sort((a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id));
}
