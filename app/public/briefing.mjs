import { normalize } from './i18n/numbers.mjs';
import { careText } from './i18n/care.mjs';
import { priorityList } from './planner.mjs';
import { planDate, unresolvedUrgent } from './screening.mjs';
import { openTasks } from './tasks.mjs';

// The ASHA's day in priority order: unresolved urgent cases, overdue
// follow-ups, follow-ups due today, then home visits due. A woman appears
// once, under her most pressing item.
export function briefingParts(visits, now = new Date()) {
  const today = planDate(0, now);
  const seen = new Set();
  const take = (list) =>
    list.filter((v) => {
      if (seen.has(v.person)) return false;
      seen.add(v.person);
      return true;
    });
  const urgent = take(unresolvedUrgent(visits));
  const open = openTasks(visits);
  const overdue = take(open.filter((v) => v.followUp.due < today));
  const tasks = take(open.filter((v) => v.followUp.due === today));
  const homes = take(priorityList(visits, 'today', now));
  return { urgent, overdue, tasks, homes };
}

const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, k) => values[k] ?? '');

export function briefingText(parts, { name, lang, nameOf }) {
  const say = (key, values = {}) => fill(careText(lang, key), values);
  const names = (list) => list.map(nameOf).join(', ');
  const withAction = (list) => list.map((v) => nameOf(v) + ', ' + v.followUp.action).join('. ');
  const lines = [say('briefHello', { name })];
  if (parts.urgent.length)
    lines.push(say('briefUrgent', { n: parts.urgent.length, list: names(parts.urgent) }));
  if (parts.overdue.length)
    lines.push(say('briefOverdue', { n: parts.overdue.length, list: withAction(parts.overdue) }));
  if (parts.tasks.length)
    lines.push(say('briefTasks', { n: parts.tasks.length, list: withAction(parts.tasks) }));
  if (parts.homes.length)
    lines.push(say('briefVisits', { n: parts.homes.length, list: names(parts.homes) }));
  if (lines.length === 1) lines.push(say('briefClear'));
  return lines.join(' ');
}

const phrases = [
  'aaj ka plan',
  'aaj ka plan batao',
  'subah ki report',
  'briefing',
  'todays briefing',
  "today's briefing",
  'todays plan',
  "today's plan",
  'आज का प्लान',
  'आज की जानकारी',
  'सुबह की रिपोर्ट',
];
export function briefingIntent(words) {
  const text = ' ' + normalize(words).replace(/[’']/g, '') + ' ';
  return phrases.some((p) => text.includes(' ' + normalize(p).replace(/[’']/g, '') + ' '));
}

// Read once per worker per Kolkata day.
export const briefingKey = (worker, now = new Date()) =>
  'saathi-briefed/' + worker + '/' + planDate(0, now);
