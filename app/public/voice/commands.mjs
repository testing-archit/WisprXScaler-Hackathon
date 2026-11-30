import { languagePack, variants } from '../i18n/catalog.mjs';
import { normalize } from '../i18n/numbers.mjs';
// Speech services write the nasal mark either way (हाँ or हां), so compare
// with chandrabindu folded into anusvara.
const fold = (s) => normalize(s).replace(/\u0901/gu, '\u0902');
export function commandFor(input, code) {
  const text = fold(input);
  for (const pack of [languagePack(code), languagePack('en')]) {
    for (const [action, aliases] of Object.entries(pack.commands)) {
      if (variants(aliases).some((word) => fold(word) === text)) return action;
    }
  }
}
