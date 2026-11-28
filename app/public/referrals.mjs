import { languagePack } from './i18n/catalog.mjs';
import { normalize } from './i18n/numbers.mjs';
export const stages = ['referred', 'reached', 'seen'];
export function referralCommand(text, code) {
  const pack = languagePack(code),
    line = normalize(text);
  const aliases = {
    seen: ['seen at facility', 'doctor saw', 'डॉक्टर ने देखा'],
    reached: [
      'pahunch gayi',
      'pahuch gayi',
      'पहुँच गई',
      'पहुंच गई',
      'reached phc',
      'reached facility',
    ],
    referred: ['referred', 'रेफर किया'],
  };
  return [...stages]
    .reverse()
    .find((k) => [pack.ui[k], ...aliases[k]].some((s) => s && line.includes(normalize(s))));
}
export function mergeReferral(visit, update) {
  const current = stages.indexOf(visit.referral);
  return { ...visit, referral: stages[Math.max(current, stages.indexOf(update.status))] };
}
