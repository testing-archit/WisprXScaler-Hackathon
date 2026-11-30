import { naturalSentence } from './natural.mjs';
import { translated, languagePack, formatText, variants } from '../i18n/catalog.mjs';
import { normalize, spokenNumber, extract, findPeople } from '../extract.mjs';
export function fieldSentences(visit, code, names, selected) {
  const pack = languagePack(code),
    sentences = [];
  function add(key, text) {
    if (!selected || selected.includes(key)) sentences.push({ key, text });
  }
  // Conversational sentences where the language has them; templates otherwise.
  const natural = (key) => naturalSentence(key, visit, code, names);
  if (visit.person) add('person', natural('person') ?? names.person);
  for (const key of ['age', 'month', 'bp', 'hb', 'weight', 'next']) {
    if (
      key === 'bp'
        ? visit.systolic != null && visit.diastolic != null
        : visit[key] != null && visit[key] !== ''
    )
      add(key, natural(key) ?? formatText(pack.readback[key], visit));
  }
  if (visit.symptoms?.length) add('symptoms', natural('symptoms') ?? names.symptoms);
  if (typeof visit.iron === 'boolean')
    add('iron', natural('iron') ?? translated(code, visit.iron ? 'takingIron' : 'noIron'));
  return sentences;
}
export function correctionField(text, code) {
  const pack = languagePack(code);
  for (const key of ['bp', 'hb', 'weight', 'month', 'age']) {
    const aliases = [key, ...variants(pack.fields[key])];
    if (
      aliases.some((alias) => (' ' + normalize(text) + ' ').includes(' ' + normalize(alias) + ' '))
    )
      return key;
  }
}
export function fillAnswer(field, text, code) {
  if (field === 'person') {
    const people = findPeople(text);
    return people.length === 1 ? { person: people[0].id } : {};
  }
  if (field === 'bp') {
    const result = extract('BP ' + text, [], code);
    return result.systolic != null
      ? { systolic: result.systolic, diastolic: result.diastolic }
      : {};
  }
  const value = spokenNumber(text, code);
  return value != null ? { [field]: value } : {};
}
