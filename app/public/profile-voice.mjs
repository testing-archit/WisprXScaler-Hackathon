import { normalize } from './i18n/numbers.mjs';
import { findPeople } from './extract.mjs';

// "Rekha ki profile", "Rekha ke baare mein batao": open and read one woman's record.
const phrases = [
  'profile',
  'ki profile',
  'ka record',
  'ki jaankari',
  'ki puri jaankari',
  'ke baare mein batao',
  'ke bare mein batao',
  'की प्रोफ़ाइल',
  'की प्रोफाइल',
  'का रिकॉर्ड',
  'की जानकारी',
  'के बारे में बताओ',
  'tell me about',
  'show profile',
];
export function profileTarget(words) {
  const text = ' ' + normalize(words) + ' ';
  if (!phrases.some((p) => text.includes(' ' + normalize(p) + ' '))) return null;
  const people = findPeople(words);
  return people.length === 1 ? people[0].id : people.length ? { choices: people } : null;
}

// "Salaah sunao", "Rekha ko salaah sunao": play advice to the woman.
const advice = ['salaah sunao', 'salah sunao', 'salaah do', 'salah do', 'salaah', 'सलाह सुनाओ', 'सलाह दो', 'सलाह', 'advice', 'counsel', 'counsel her', 'play advice'];
export function counselIntent(words) {
  const text = ' ' + normalize(words) + ' ';
  if (!advice.some((p) => text.includes(' ' + normalize(p) + ' '))) return null;
  const people = findPeople(words);
  return { person: people.length === 1 ? people[0].id : null };
}
