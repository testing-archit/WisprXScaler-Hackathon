import { households, offsetDate } from './register.mjs';

const values = new Map();
function words(value, variants) {
  for (const word of variants.split('|')) values.set(word, value);
}
[
  'zero|शून्य',
  'one|ek|एक|पहला|पहली|first',
  'two|do|दो|दूसरा|second',
  'three|teen|तीन|तीसरा|third',
  'four|chaar|char|चार|चौथा|fourth',
  'five|paanch|panch|पाँच|पांच|पांचवां|fifth',
  'six|chhe|छह|छः|छे|छठा|sixth',
  'seven|saat|saatvan|satvan|सात|सातवां|सातवाँ|सातवें|सातवा|सात्वा|seventh',
  'eight|aath|आठ|आठवां|eighth',
  'nine|nau|नौ|नवां|ninth',
  'ten|das|दस',
  'eleven|gyarah|ग्यारह',
  'twelve|barah|बारह',
  'thirteen|terah|तेरह',
  'fourteen|chaudah|चौदह',
  'fifteen|pandrah|पंद्रह',
  'sixteen|solah|सोलह',
  'seventeen|satrah|सत्रह',
  'eighteen|atharah|अठारह',
  'nineteen|unnis|उन्नीस',
].forEach((variants, i) => words(i, variants));
for (const [n, list] of [
  [20, 'twenty|bees|bis|बीस'],
  [25, 'pachis|pachchees|पच्चीस'],
  [30, 'thirty|tees|tis|तीस'],
  [35, 'paintis|पैंतीस'],
  [40, 'forty|chalis|chaalis|चालीस|चालिस'],
  [45, 'paintalis|पैंतालीस'],
  [50, 'fifty|pachas|pachaas|पचास'],
  [55, 'pachpan|पचपन'],
  [60, 'sixty|saath|साठ'],
  [65, 'painsath|पैंसठ'],
  [70, 'seventy|sattar|सत्तर'],
  [75, 'pachhattar|पचहत्तर'],
  [80, 'eighty|assi|अस्सी'],
  [85, 'pachasi|पचासी'],
  [90, 'ninety|nabbe|नब्बे'],
  [95, 'pachanve|पचानवे'],
  [100, 'hundred|sau|सो|सौ'],
  [1.5, 'dedh|डेढ़|डेढ'],
  [2.5, 'dhai|ढाई'],
])
  words(n, list);

export function normalize(s) {
  return s
    .toLowerCase()
    .normalize('NFC')
    .replace(/[०-९]/g, (c) => String('०१२३४५६७८९'.indexOf(c)))
    .replace(/(?<=\d),(?=\d{3}\b)/g, '')
    .replace(/(?<=\d)\s*(?:वीं|वां|वाँ|वें|वा|th|nd|rd|st)(?=\s|$)/gu, '')
    .replace(/(?:मे|में)(?=हीमोग्लोबिन)/gu, ' में ')
    .replace(/b\s*\.\s*p\.?|बी\s*[॰.]?\s*पी[.॰]?/gu, ' bp ')
    .replace(/[।,;:!?()[\]]/g, ' ')
    .replace(/(?<!\d)\.|\.(?!\d)/g, ' ')
    .replace(/[-–]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
export function spokenNumber(input) {
  const tokens = normalize(input).split(' ').filter(Boolean);
  if (!tokens.length) return null;
  let half = 0;
  if (['saade', 'sadhe', 'साढ़े', 'साढे', 'साढ़े'].includes(tokens[0])) {
    half = 0.5;
    tokens.shift();
  }
  let total = 0,
    group = null,
    decimal = false,
    fraction = '';
  for (const token of tokens) {
    if (token === 'and' && total && group === null) continue;
    if (
      ['point', 'decimal', 'दशमलव', 'पॉइंट', 'प्वाइंट'].includes(token) &&
      !decimal &&
      (group !== null || total)
    ) {
      decimal = true;
      continue;
    }
    const n = /^\d+(?:\.\d+)?$/.test(token) ? Number(token) : values.get(token);
    if (n === undefined) return null;
    if (decimal) {
      if (!Number.isInteger(n) || n > 9) return null;
      fraction += n;
      continue;
    }
    if (n === 100 && group !== 100 && !total) {
      total = 100 * (group ?? 1);
      group = null;
      continue;
    }
    if (group !== null && !(group >= 20 && group < 100 && group % 10 === 0 && n < 10)) return null;
    group = (group ?? 0) + n;
  }
  if ((group === null && !total) || (decimal && !fraction)) return null;
  return total + (group ?? 0) + half + (fraction ? Number('0.' + fraction) : 0);
}
const numericWord =
  '(?:[0-9]+(?:\\.[0-9]+)?|' +
  [...values.keys(), 'saade', 'sadhe', 'साढ़े', 'साढे', 'point', 'दशमलव', 'and']
    .sort((a, b) => b.length - a.length)
    .join('|') +
  ')';
const number = '(' + numericWord + '(?: +' + numericWord + ')*)';
function readMatch(text, patterns) {
  for (const pattern of patterns) {
    const match = text.match(new RegExp('(?:^|\\s)' + pattern + '(?=\\s|$|/)', 'u'));
    if (match) return match.slice(1).map(spokenNumber);
  }
}
export function findPeople(s) {
  const text = ' ' + normalize(s) + ' ';
  return households.filter((p) =>
    [
      p.name,
      p.hi,
      p.name.split(' ')[0],
      p.hi.split(' ')[0],
      ...(p.id === 'home-1' ? ['रेखा', 'rekha', 'reka'] : []),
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
export function extract(input, previousSymptoms = []) {
  const text = normalize(input),
    result = {};
  const people = findPeople(input);
  if (people.length === 1) result.person = people[0].id;
  const bp = readMatch(text, [
    '(?:bp|blood pressure|ब्लड प्रेशर|रक्तचाप|बिपी) *(?:is |था |है |was )?' +
      number +
      ' *(?:/|by|over|बाय|बाई|बटा|बटे|पर) *' +
      number,
  ]);
  if (bp && bp.every((n) => n !== null)) [result.systolic, result.diastolic] = bp;
  const age = readMatch(text, [
    '(?:age|aged|umar|उम्र|उमर) ' + number,
    number + ' (?:years old|साल की)',
  ]);
  const month = readMatch(text, [
    number + ' (?:mahina|mahine|महीना|महिना|महीने|माह|months?|मंथ)',
    '(?:month|महीना) ' + number,
  ]);
  const hb = readMatch(text, [
    '(?:hb|एचबी|एच बी|हीमोग्लोबिन|हीमोग्लोबीन|hemoglobin|haemoglobin) (?:is |था |है )?' + number,
  ]);
  const weight = readMatch(text, [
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
    for (const [key, pattern] of Object.entries(symptomPatterns)) {
      const m = pattern.exec(line);
      if (!m) continue;
      const before = line.slice(0, m.index),
        after = line.slice(m.index + m[0].length);
      const negated =
        /(?:\bno|without|denies|no history of)\s+(?:(?:leg|vaginal)\s+)?$/u.test(before) ||
        /(?:\bno|without|denies) [^,]{0,32} (?:or|and) $/u.test(before) ||
        /^\s*(?:nahi|nahin|नहीं|नही)/u.test(after);
      if (negated) symptoms.delete(key);
      else symptoms.add(key);
      mentioned = true;
    }
  }
  if (mentioned) result.symptoms = [...symptoms];
  if (/(?:next visit|अगली मुलाकात|अगली विजिट|agli visit).*?(?:tomorrow|कल|kal)/u.test(text))
    result.next = offsetDate(1);
  return result;
}
