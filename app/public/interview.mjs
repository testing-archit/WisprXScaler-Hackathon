import { normalize, spokenNumber } from './i18n/numbers.mjs';
import { fillAnswer } from './voice/readback.mjs';
import { commandFor } from './voice/commands.mjs';
import { findPeople } from './extract.mjs';

// A spoken antenatal interview: the app asks one question at a time, in the
// order an ANM would, understands the answer, and never saves anything itself.
// When it ends, the filled draft goes to the usual read-back and confirmation.
export const dangerSigns = ['bleeding', 'headache', 'vision', 'swelling', 'movement', 'breathless', 'fever'];

// The questions still needed for this draft. Filled fields are not asked again.
export function interviewSteps(draft) {
  const steps = [];
  if (!draft.person) steps.push('person');
  if (draft.systolic == null || draft.diastolic == null) steps.push('bp');
  if (draft.hb == null) steps.push('hb');
  if (draft.weight == null) steps.push('weight');
  for (const sign of dangerSigns) if (!(draft.symptoms || []).includes(sign)) steps.push('sign:' + sign);
  if (typeof draft.iron !== 'boolean') steps.push('iron');
  return steps;
}

// Hindi and Hinglish, with common Bhojpuri (ha ho, ba, naikhe), Maithili
// (achhi, nai) and Magahi (hau) forms, and English.
const yesWords = ['haan', 'ha', 'han', 'ji haan', 'haan ji', 'hai', 'haan hai', 'ho raha hai', 'ha ho', 'haan ho', 'ba', 'hau', 'achhi', 'हाँ', 'हां', 'जी हाँ', 'है', 'हाँ हो', 'बा', 'हऊ', 'अछि', 'yes', 'yes she has', 'she has', 'yeah'];
const noWords = ['nahi', 'nahin', 'na', 'ji nahi', 'nahi hai', 'koi nahi', 'bilkul nahi', 'na ho', 'naikhe', 'naikhi', 'nai', 'nahi achhi', 'नहीं', 'जी नहीं', 'नहीं है', 'कोई नहीं', 'ना हो', 'नइखे', 'नै', 'no', 'none', 'not at all', 'nope'];
const finishWords = ['bas', 'bas itna', 'ho gaya', 'khatam', 'band karo', 'बस', 'हो गया', 'ख़त्म', 'खत्म', 'बंद करो', 'done', 'finish', 'that is all', "that's all"];
const resumeWords = ['aage', 'aage chalo', 'chalo', 'shuru karo', 'phir se shuru', 'आगे', 'आगे चलो', 'चलो', 'continue', 'resume', 'go on', 'start'];
const startWords = ['visit shuru karo', 'naya visit', 'nayi visit', 'sawal poochho', 'sawal pucho', 'guided visit', 'विज़िट शुरू करो', 'नई विज़िट', 'सवाल पूछो', 'start a visit', 'start guided visit'];
export const resumeIntent = (words) => phraseIn(normalize(words).replace(/[.?!।]+$/u, '').trim(), resumeWords);
export const startIntent = (words) => {
  const text = ' ' + normalize(words) + ' ';
  return startWords.some((w) => text.includes(' ' + normalize(w) + ' '));
};
const skipWords = ['pata nahi', 'maloom nahi', 'chhodo', 'chodo', 'baad mein', 'पता नहीं', 'मालूम नहीं', 'छोड़ो', 'बाद में', "don't know", 'dont know', 'not sure', 'skip', 'next'];

const phraseIn = (text, list) => list.some((w) => text === normalize(w));
const units = /\s*(kilo(gram)?s?|kgs?|kg|किलो|grams?|gram|g ?\/ ?dl|ग्राम|mmhg)\b\.?/giu;

// What one spoken answer means for one question.
export function answerStep(step, words, code = 'hi') {
  const text = normalize(words).replace(/[.?!।]+$/u, '').trim();
  if (!text) return { action: 'unclear' };
  // Workers mix languages, so Hindi commands work whatever language is set.
  const command = commandFor(words, code) || commandFor(words, 'hi');
  // "Ruko" pauses the interview; "bas" or "ho gaya" ends it and goes to the check.
  if (phraseIn(text, finishWords)) return { action: 'finish' };
  if (command === 'stop') return { action: 'pause' };
  if (command === 'repeat') return { action: 'repeat' };
  if (command === 'back') return { action: 'back' };
  if (phraseIn(text, skipWords) || command === 'skip') return { action: 'skip' };
  const yes = phraseIn(text, yesWords) || command === 'yes';
  const no = phraseIn(text, noWords) || command === 'no';

  if (step.startsWith('sign:')) {
    if (yes) return { action: 'set', changes: { addSymptom: step.slice(5) } };
    if (no) return { action: 'set', changes: { denied: step.slice(5) } };
    return { action: 'unclear' };
  }
  if (step === 'iron') {
    if (yes) return { action: 'set', changes: { iron: true } };
    if (no) return { action: 'set', changes: { iron: false } };
    return { action: 'unclear' };
  }
  if (step === 'person') {
    const people = findPeople(words);
    if (people.length === 1) return { action: 'set', changes: { person: people[0].id } };
    return people.length ? { action: 'unclear', choices: people } : { action: 'unclear' };
  }
  const cleaned = String(words).replace(units, ' ').trim();
  if (step === 'bp') {
    const bp = fillAnswer('bp', cleaned, code);
    return bp.systolic != null ? { action: 'set', changes: bp } : { action: 'unclear' };
  }
  const value = spokenNumber(cleaned, code) ?? spokenNumber(cleaned, 'hi') ?? spokenNumber(cleaned, 'en');
  return value != null ? { action: 'set', changes: { [step]: value } } : { action: 'unclear' };
}

// Applies an answer to a copy of the draft and to the list of signs asked.
export function applyAnswer(draft, result) {
  const next = { ...draft, symptoms: [...(draft.symptoms || [])], asked: [...(draft.asked || [])] };
  const c = result.changes || {};
  if (c.addSymptom) {
    if (!next.symptoms.includes(c.addSymptom)) next.symptoms.push(c.addSymptom);
    next.asked.push(c.addSymptom);
  } else if (c.denied) next.asked.push(c.denied);
  else Object.assign(next, c);
  return next;
}

// Values that are possible but unusual are read back for a second listen
// instead of being taken silently.
export function implausible(step, changes) {
  if (step === 'bp') return changes.systolic > 220 || changes.systolic < 70 || changes.diastolic > 140 || changes.diastolic < 40 || changes.diastolic >= changes.systolic;
  if (step === 'hb') return changes.hb < 3 || changes.hb > 18;
  if (step === 'weight') return changes.weight < 30 || changes.weight > 120;
  return false;
}
