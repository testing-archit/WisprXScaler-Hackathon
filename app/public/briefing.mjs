import { normalize } from './i18n/numbers.mjs';
import { careText } from './i18n/care.mjs';
import { priorityList } from './planner.mjs';
import { planDate, unresolvedUrgent } from './screening.mjs';
import { openTasks } from './tasks.mjs';
import { households } from './register.mjs';
import { hbncSchedule } from './hbnc.mjs';

// The ASHA's day in priority order: unresolved urgent cases, overdue
// follow-ups, follow-ups due today, then home visits due. A woman appears
// once, under her most pressing item.
export function briefingParts(visits, now = new Date(), ncd = []) {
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
  // Newborns whose HBNC home visit window is open today.
  const people = [...new Set(visits.map((v) => v.person))];
  const newborns = take(
    people
      .map((id) => households.find((h) => h.id === id))
      .filter((h) => h?.birthDate)
      .filter((h) => hbncSchedule(h.birthDate, visits.filter((v) => v.person === h.id), now).some((c) => c.status === 'due'))
      .map((h) => visits.filter((v) => v.person === h.id).sort((a, b) => b.at.localeCompare(a.at))[0]),
  );
  const homes = take(priorityList(visits, 'today', now));
  return { urgent, overdue, tasks, newborns, homes, ...(ncd.length ? { ncd } : {}) };
}

const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, k) => values[k] ?? '');

export function briefingText(parts, { name, lang, nameOf, needName }) {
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
  if (parts.newborns?.length)
    lines.push(say('briefNewborns', { n: parts.newborns.length, list: names(parts.newborns) }));
  if (parts.ncd?.length)
    lines.push(say('briefNcd', { n: parts.ncd.length, list: parts.ncd.map((x) => nameOf(x) + ', ' + (needName ? needName(x.need) : x.need)).join('. ') }));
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
