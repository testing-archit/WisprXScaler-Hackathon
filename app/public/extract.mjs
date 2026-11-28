import { households, offsetDate } from './register.mjs';
import { languagePack, languages, variants } from './i18n/catalog.mjs';
import { spokenNumber, normalize, numberProfile, alternatives } from './i18n/numbers.mjs';
export { spokenNumber, normalize };
export function findPeople(s) {
  const text = ' ' + normalize(s) + ' ';
  return households.filter((p) =>
    [
      p.name,
      p.hi,
      p.name.split(' ')[0],
      p.hi.split(' ')[0],
      ...(p.id === 'home-1'
        ? ['रेखा', 'rekha', 'reka', 'ரேகா', 'রেখা', 'రేఖ', 'રેખા', 'ರೇಖಾ', 'രേഖ', 'ରେଖା', 'ਰੇਖਾ']
        : []),
    ].some((k) => text.includes(' ' + k.toLowerCase() + ' ')),
  );
}
const symptomPatterns = {
  swelling: /swelling|swollen|soojan|sujan|सुजन|सूजन/u,
  bleeding:
    /\bbleeding\b|\bbleeds?\b|khoon (?:aa|beh)|खून (?:आ रहा|आया|बह रहा|बहना)|रक्तस्राव|ब्लीडिंग/u,
  headache: /severe headache|tez sar ?dard|तेज[़]? सिर ?दर्द/u,
  vision: /blurred vision|dhundhla|धुंधला/u,
  movement: /reduced (?:baby|fetal) movement|हलचल कम|कम हलचल/u,
  seizures: /convulsions|seizures|fits|दौरे/u,
  caesarean: /previous (?:c section|caesarean|cesarean)|पिछला सीज़ेरियन/u,
  stillbirth: /previous stillbirth|history of stillbirth|पिछला मृत जन्म/u,
};
export function extract(input, previousSymptoms = [], code = 'hi') {
  const text = normalize(input),
    result = {};
  const pack = languagePack(code);
  const number = numberProfile(code).number;
  const field = (key) =>
    '(?:' + alternatives(pack.fields[key], languages.get('en').fields[key]) + ')';
  function readMatch(text, patterns) {
    for (const pattern of patterns) {
      const match = text.match(new RegExp('(?:^|\\s)' + pattern + '(?=\\s|$|/)', 'u'));
      if (match) return match.slice(1).map((value) => spokenNumber(value, code));
    }
  }
  const people = findPeople(input);
  if (people.length === 1) result.person = people[0].id;
  // A bare pair is also a common reply to a BP correction prompt. Require the
  // whole utterance so dates and unrelated fractions cannot become BP readings.
  const pair =
    number +
    ' *(?:' +
    alternatives(pack.bpJoiners) +
    '|/|by|over|bata|bate|बाय|बाई|बटा|बटे में|बटे|ओवर|पर) *' +
    number;
  const standalone = text.match(
    new RegExp('^(?:(?:नहीं|नही|nahi|no) )?' + pair + '(?: mmhg)?$', 'u'),
  );
  const bp = standalone
    ? standalone.slice(1).map((value) => spokenNumber(value, code))
    : readMatch(text, [
        field('bp') + ' *' + pair,
        '(?:bp|blood pressure|ब्लड प्रेशर|रक्तचाप|बिपी) *(?:is |था |है |was )?' + pair,
      ]);
  if (bp && bp.every((n) => n !== null)) [result.systolic, result.diastolic] = bp;
  const age = readMatch(text, [
    field('age') + ' ' + number,
    '(?:age|aged|umar|उम्र|उमर) ' + number,
    number + ' (?:years old|साल की)',
  ]);
  const month = readMatch(text, [
    number + ' ' + field('month'),
    field('month') + ' ' + number,
    number + ' (?:mahina|mahine|महीना|महिना|महीने|माह|months?|मंथ)',
    '(?:month|महीना) ' + number,
  ]);
  const hb = readMatch(text, [
    field('hb') + ' ' + number,
    number + ' ' + field('hb'),
    '(?:hb|एचबी|एच बी|हीमोग्लोबिन|हीमोग्लोबीन|hemoglobin|haemoglobin) (?:is |था |है )?' + number,
  ]);
  const weight = readMatch(text, [
    field('weight') + ' ' + number,
    number + ' ' + field('kg'),
    '(?:weight|वजन|वज़न|wazan) (?:is |था |है )?' + number,
    number + ' (?:kg|kilos?|किलो)',
  ]);
  for (const [key, candidate] of Object.entries({ age, month, hb, weight }))
    if (candidate?.[0] != null) result[key] = candidate[0];
  if (/(?:iron|आईरन|आयरन|आइरन|लौह)/u.test(text)) {
    if (
      /(?:not taking|stopped|missed|doesn.t take|nahi le|नहीं ले|नही ले|नहीं खा|नहीं ली)/u.test(
        text,
      )
    )
      result.iron = false;
    else if (/(?:taking|takes|le rahi|ले रही|खा रही|ली है)/u.test(text)) result.iron = true;
  }
  const hasPhrase = (value, aliases) =>
    variants(aliases).some((phrase) => (' ' + value + ' ').includes(' ' + normalize(phrase) + ' '));
  if (hasPhrase(text, pack.fields.iron) || hasPhrase(text, pack.dialect?.ironMissed)) {
    if (hasPhrase(text, pack.fields.ironMissed) || hasPhrase(text, pack.dialect?.ironMissed))
      result.iron = false;
    else if (hasPhrase(text, pack.fields.ironTaking)) result.iron = true;
  }
  const symptoms = new Set(previousSymptoms);
  let mentioned = false;
  // Preserve unrelated observations when a correction changes one symptom.
  for (const clause of input.toLowerCase().split(/[,.;।]|\s+(?:but|लेकिन)\s+/u)) {
    const line = normalize(clause);
    if (/(?:no symptoms|कोई लक्षण नहीं)/u.test(line)) {
      symptoms.clear();
      mentioned = true;
      continue;
    }
    const keys = new Set([...Object.keys(symptomPatterns), ...Object.keys(pack.symptoms)]);
    for (const key of keys) {
      const aliases = alternatives(
        pack.symptoms[key],
        key === 'swelling' ? pack.dialect?.swelling : '',
      );
      const pattern = new RegExp(
        [
          symptomPatterns[key]?.source,
          aliases && '(?<![\\p{L}\\p{M}])(?:' + aliases + ')(?![\\p{L}\\p{M}])',
        ]
          .filter(Boolean)
          .join('|'),
        'u',
      );
      const m = pattern.exec(line);
      if (!m) continue;
      const before = line.slice(0, m.index),
        after = line.slice(m.index + m[0].length);
      const negated =
        /(?:\bno|without|denies|no history of)\s+(?:(?:leg|vaginal)\s+)?$/u.test(before) ||
        /(?:\bno|without|denies) [^,]{0,32} (?:or|and) $/u.test(before) ||
        /^\s*(?:nahi|nahin|नहीं|नही)/u.test(after);
      if (
        negated ||
        new RegExp('^\\s*(?:' + alternatives(pack.fields.negative) + ')(?= |$)', 'u').test(after) ||
        new RegExp('(?:^| )(?:' + alternatives(pack.fields.negative) + ')\\s*$', 'u').test(before)
      )
        symptoms.delete(key);
      else symptoms.add(key);
      mentioned = true;
    }
  }
  if (mentioned) result.symptoms = [...symptoms];
  if (/(?:next visit|अगली मुलाकात|अगली विजिट|agli visit).*?(?:tomorrow|कल|kal)/u.test(text))
    result.next = offsetDate(1);
  return result;
}
