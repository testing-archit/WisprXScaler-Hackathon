import { languagePack, variants } from '../i18n/catalog.mjs';
import { normalize } from '../i18n/numbers.mjs';
export function commandFor(input, code) {
  const text = normalize(input);
  for (const pack of [languagePack(code), languagePack('en')]) {
    for (const [action, aliases] of Object.entries(pack.commands)) {
      if (variants(aliases).some((word) => normalize(word) === text)) return action;
    }
  }
}
