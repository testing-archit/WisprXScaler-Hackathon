import { spokenNumber } from './i18n/numbers.mjs';
import { planDate } from './screening.mjs';

// Turns an ANM's spoken instruction into a follow-up task, for example
// "kal tak BP dobara check karo" or "recheck Hb in three days".
// Dates use the Asia/Kolkata calendar, as the work plan does.
const end = '(?=$|[\\s,.।!?])';
const start = '(?<=^|[\\s,.।!?])';
const count = '([\\p{L}\\p{N}]+)';
const datePhrases = [
  [new RegExp(start + '(?:day after tomorrow|parson|parso|परसों|परसो)' + end, 'iu'), () => 2],
  [new RegExp(start + '(?:tomorrow|kal|कल)' + end, 'iu'), () => 1],
  [new RegExp(start + '(?:today|aaj hi|aaj|आज ही|आज)' + end, 'iu'), () => 0],
  [
    new RegExp(start + '(?:next week|agle hafte|agle hafte mein|अगले (?:हफ्ते|हफ़्ते)(?: में)?)' + end, 'iu'),
    () => 7,
  ],
  [new RegExp(start + '(?:in|within) ' + count + ' days?' + end, 'iu'), (m) => days(m[1])],
  [new RegExp(start + count + ' days?' + end, 'iu'), (m) => days(m[1])],
  [
    new RegExp(start + count + ' (?:din|दिन)(?: (?:mein|me|main|baad|ke andar|में|बाद|के अंदर))?' + end, 'iu'),
    (m) => days(m[1]),
  ],
  [new RegExp(start + '(?:ek hafte|एक (?:हफ्ते|हफ़्ते))(?: (?:mein|me|में))?' + end, 'iu'), () => 7],
];
const filler = new RegExp(
  start + '(?:tak|तक|by|please|kripya|कृपया|ke liye|के लिए|for)' + end,
  'giu',
);

function days(word) {
  const n = spokenNumber(word, 'hi') ?? spokenNumber(word, 'en');
  return Number.isInteger(n) && n >= 0 && n <= 60 ? n : null;
}

export function parseDue(words, now = new Date()) {
  for (const [pattern, offset] of datePhrases) {
    const match = pattern.exec(words);
    if (!match) continue;
    const n = offset(match);
    if (n == null) continue;
    return { due: planDate(n, now), match: match[0] };
  }
  return { due: null, match: '' };
}

export function parseTask(words, now = new Date()) {
  const text = String(words).trim();
  const { due, match } = parseDue(text, now);
  let action = match ? text.replace(match, ' ') : text;
  action = action
    .replace(filler, ' ')
    .replace(/\s+([,.।!?])/gu, '$1')
    .replace(/\s+/g, ' ')
    .replace(/^[\s,.।!?]+|[\s,.।!?]+$/gu, '')
    .trim();
  if (action) action = action[0].toLocaleUpperCase() + action.slice(1);
  return { action: action.slice(0, 280), due };
}
