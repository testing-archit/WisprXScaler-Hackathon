import { languages, languagePack, variants } from './catalog.mjs';
const digitMap = new Map();
for (const { digits } of languages.values())
  Array.from(digits).forEach((ch, i) => digitMap.set(ch, String(i)));
export function normalize(input) {
  return String(input)
    .toLowerCase()
    .normalize('NFC')
    .replace(/\p{Nd}/gu, (ch) => digitMap.get(ch) ?? ch)
    .replace(/(?:^|\s)एक(?:सौ|सो)(?=\s|$)/gu, ' एक सौ ')
    .replace(/(?<=\d),(?=\d{3}\b)/g, '')
    .replace(/(?<=\d)\s*(?:-?ஆவது|ম|তম|वीं|वां|वाँ|वें|वा|th|nd|rd|st)(?=\s|$)/gu, '')
    .replace(/(?:मे|में)(?=हीमोग्लोबिन)/gu, ' में ')
    .replace(/b\s*\.\s*p\.?|बी\s*[॰.]?\s*पी[.॰]?/gu, ' bp ')
    .replace(/(?<=\d):(?=\d)/g, '∶')
    .replace(/[।,;:!?()[\]]/g, ' ')
    .replace(/(?<!\d)\.|\.(?!\d)/g, ' ')
    .replace(/\bhundred\s+and\s+/g, 'hundred ')
    .replace(/[-–]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
export const patternEscape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export function alternatives(...lists) {
  return [
    ...new Set(
      lists
        .flatMap((s) => variants(s))
        .map(normalize)
        .filter(Boolean),
    ),
  ]
    .sort((a, b) => b.length - a.length)
    .map(patternEscape)
    .join('|');
}
const profiles = new Map();
export function numberProfile(code = 'hi') {
  if (profiles.has(code)) return profiles.get(code);
  const pack = languagePack(code),
    dictionary = new Map();
  const add = (words, value) => variants(words).forEach((w) => dictionary.set(normalize(w), value));
  for (const lang of [languages.get('en'), pack]) {
    lang.numbers.forEach((s, i) => add(s, i));
    lang.ordinals.forEach((s, i) => add(s, i + 1));
    for (const [field, val] of Object.entries({
      hundred: 100,
      thousand: 1000,
      point: 'point',
      halfPrefix: 'half',
      halfSuffix: 'suffix',
      quarterPrefix: 'quarter',
      lessQuarterPrefix: 'less',
      oneHalf: 1.5,
      twoHalf: 2.5,
    }))
      add(lang[field], val);
  }
  add('point|decimal', 'point');
  if (pack.dialect?.twentyEight) add(pack.dialect.twentyEight, 28);
  const keys = [...dictionary.keys()].filter(Boolean).sort((a, b) => b.length - a.length);
  const token = '(?:[0-9]+(?:\\.[0-9]+)?|' + keys.map(patternEscape).join('|') + ')';
  const profile = {
    dictionary,
    number: '(' + token + '(?: +' + token + ')*)',
    tokenizer: new RegExp(token + '(?= |$)', 'uy'),
  };
  profiles.set(code, profile);
  return profile;
}
export function spokenNumber(input, code = 'hi') {
  const text = normalize(input);
  const { dictionary, tokenizer } = numberProfile(code);
  if (dictionary.has(text) && typeof dictionary.get(text) === 'number') return dictionary.get(text);
  const tokens = [];
  for (let pos = 0; pos < text.length; ) {
    tokenizer.lastIndex = pos;
    const match = tokenizer.exec(text);
    if (!match) return null;
    tokens.push(dictionary.get(match[0]) ?? Number(match[0]));
    pos = tokenizer.lastIndex + 1;
  }
  let offset = 0;
  const fractions = { half: 0.5, quarter: 0.25, less: -0.25 };
  if (Object.hasOwn(fractions, tokens[0])) offset = fractions[tokens.shift()];
  if (tokens.at(-1) === 'suffix') {
    offset += 0.5;
    tokens.pop();
  }
  if (!tokens.length) return null;
  const point = tokens.indexOf('point');
  if (point >= 0) {
    const decimal = tokens.splice(point);
    if (!point || decimal.length < 2 || decimal.slice(1).some((n) => !Number.isInteger(n) || n > 9))
      return null;
    offset += Number('0.' + decimal.slice(1).join(''));
  }
  let total = 0,
    hundreds = 0,
    units = null;
  for (const [index, n] of tokens.entries()) {
    if (typeof n !== 'number' || !Number.isFinite(n)) return null;
    if (n === 1000) {
      if (total) return null;
      total = (hundreds + (units ?? 0) || 1) * 1000;
      hundreds = 0;
      units = null;
    } else if (n === 100) {
      if (hundreds) return null;
      hundreds = (units ?? 1) * 100;
      units = null;
    } else if (units === null) units = n;
    else if (units >= 20 && units < 100 && units % 10 === 0 && n < 10) units += n;
    else if (index === 1 && units === 1 && n >= 10 && n < 100 && /^one /.test(text)) {
      hundreds = 100;
      units = n;
    } else return null;
  }
  return total + hundreds + (units ?? 0) + offset;
}
