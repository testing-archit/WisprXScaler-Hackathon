import { normalize } from './i18n/numbers.mjs';
import { findPeople } from './extract.mjs';
import { assignedTasks } from './screening.mjs';
import { commandFor } from './voice/commands.mjs';

// Spoken phrases for the ASHA's assigned follow-ups. Hindi, Hinglish and English.
const donePhrases = [
  'ho gaya',
  'ho gayi',
  'kar diya',
  'kar liya',
  'kaam pura',
  'kaam poora',
  'pura ho gaya',
  'poora ho gaya',
  'हो गया',
  'हो गई',
  'कर दिया',
  'कर लिया',
  'काम पूरा',
  'पूरा हो गया',
  'task done',
  'task complete',
  'task completed',
  'follow up done',
  'followup done',
];
const listPhrases = [
  'mere kaam',
  'mera kaam',
  'kaam batao',
  'kya kaam hai',
  'aaj ka kaam',
  'aaj ke kaam',
  'मेरे काम',
  'मेरा काम',
  'काम बताओ',
  'क्या काम है',
  'आज का काम',
  'आज के काम',
  'my tasks',
  'my follow ups',
  'my followups',
  'assigned tasks',
];
const has = (text, phrases) => phrases.some((p) => (' ' + text + ' ').includes(' ' + normalize(p) + ' '));

export function taskIntent(words) {
  const text = normalize(words);
  if (has(text, donePhrases)) return 'done';
  if (has(text, listPhrases)) return 'list';
  return null;
}

export function openTasks(visits) {
  return visits
    .filter((v) => v.followUp && !v.followUp.completedAt)
    .sort(
      (a, b) =>
        a.followUp.due.localeCompare(b.followUp.due) || a.id.localeCompare(b.id),
    );
}

// Picks the task a spoken "done" refers to. A name narrows the list; with no
// name, a single open task is unambiguous. Anything else needs a question.
export function taskFor(words, visits) {
  const open = openTasks(visits);
  const people = new Set(findPeople(words).map((p) => p.id));
  const named = people.size ? open.filter((v) => people.has(v.person)) : open;
  if (named.length === 1) return { visit: named[0] };
  return { choices: named.length ? named : people.size ? [] : open };
}

// Workers mix languages, so "haan" confirms even when the app is set to English.
export function saidYes(answer, code) {
  return [code, 'hi'].some((c) => commandFor(answer, c) === 'yes');
}

export { assignedTasks };
