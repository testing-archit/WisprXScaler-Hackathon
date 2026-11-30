import { stockItems, stockStatus, parseStock } from '../stock.mjs';
import { depthText } from '../i18n/depth.mjs';
import { state, escape, action, label, person, when, idkey, toast } from '../state.mjs';
import { households, workers } from '../register.mjs';
import { sheet } from './frame.mjs';
import { speak } from '../audio.mjs';
import { listenOnce } from '../voice/one-shot.mjs';
import { saidYes } from '../tasks.mjs';
import { put } from '../storage.mjs';
import { sync } from '../sync.mjs';
import { newId } from '../identity.mjs';

const dt = (key, values) => depthText(state.language, key, values);
const worker = () => state.worker || workers[0];
const itemName = (item, lang = state.language) => depthText(lang, 'stock_' + item);

export function openStock(message = '') {
  const rows = stockStatus(state.stock || [], worker());
  const mine = households.filter((h) => h.worker === worker() && !h.legacy);
  sheet(
    dt('stockTitle'),
    '<p class="sub">' +
      escape(dt('stockHint')) +
      '</p><div class="actions">' +
      action('stockListen', dt('stockSpeak'), 'mic', 'primary') +
      '</div>' +
      (message ? '<p class="notice" role="status">' + escape(message) + '</p>' : '') +
      '<div class="stock-rows">' +
      rows
        .map(
          (r) =>
            '<div class="stock-row' +
            (r.low ? ' low' : '') +
            '"><div><strong>' +
            escape(itemName(r.item)) +
            '</strong><small>' +
            escape(r.daysLeft != null ? dt('daysLeft', { n: r.daysLeft }) : dt('noUse')) +
            (r.lastGiven ? ' · ' + escape(when(r.lastGiven.at)) : '') +
            '</small></div><b>' +
            r.balance +
            ' <small>' +
            escape(dt('unit_' + r.unit)) +
            '</small></b>' +
            (r.out
              ? '<span class="sev sev-urgent">' + escape(dt('outStock')) + '</span>'
              : r.low
                ? '<span class="sev sev-review">' + escape(dt('lowStock')) + '</span>'
                : '') +
            '</div>',
        )
        .join('') +
      '</div><form id="stockForm" class="stock-form"><label>' +
      escape(dt('stockTitle')) +
      '<select name="item">' +
      Object.keys(stockItems).map((k) => '<option value="' + k + '">' + escape(itemName(k)) + '</option>').join('') +
      '</select></label><label>' +
      escape(dt('stockGiven')) +
      ' / ' +
      escape(dt('stockReceived')) +
      '<select name="kind"><option value="given">' +
      escape(dt('stockGiven')) +
      '</option><option value="received">' +
      escape(dt('stockReceived')) +
      '</option></select></label><label>' +
      escape(dt('stockQty')) +
      '<input name="qty" type="number" min="1" max="1000" required inputmode="numeric"></label><label>' +
      escape(dt('stockTo')) +
      '<select name="person"><option value=""></option>' +
      mine.map((h) => '<option value="' + escape(h.id) + '">' + escape(label(h)) + '</option>').join('') +
      '</select></label><button class="secondary" type="submit">' +
      escape(dt('stockSave')) +
      '</button></form>',
    'stock',
  );
}

async function save(entry) {
  const event = { id: newId(), worker: worker(), at: new Date().toISOString(), confirmed: true, ...entry };
  if (!event.person) delete event.person;
  await put(idkey('stock', event.id), event);
  await sync();
  toast(dt('stockSaved'));
}

// A spoken stock sentence: read back, saved only after a yes.
export async function handleStockWords(words) {
  const lang = state.dictation;
  const parsed = parseStock(words, lang);
  if (!parsed) return false;
  if (parsed.kind === 'query') {
    const rows = stockStatus(state.stock || [], worker());
    const text = rows
      .map((r) => depthText(lang, 'stockSummary', { item: itemName(r.item, lang), n: r.balance }) + (r.low ? ' (' + depthText(lang, 'lowStock') + ')' : ''))
      .join(', ');
    openStock();
    speak(text, lang);
    return true;
  }
  if (!parsed.qty) {
    openStock(depthText(lang, 'stockUnclear'));
    speak(depthText(lang, 'stockUnclear'), lang);
    return true;
  }
  const to = parsed.person ? label(person(parsed.person)) : '';
  const question = depthText(lang, parsed.kind === 'given' ? 'stockConfirmGiven' : 'stockConfirmReceived', {
    qty: parsed.qty,
    item: itemName(parsed.item, lang),
    to: to ? (lang === 'hi' ? to + ' को ' : ' to ' + to) : '',
  });
  openStock(question);
  await new Promise((done) => speak(question, lang, done));
  let answer = '';
  try {
    answer = await listenOnce();
  } catch {
    /* Silence: nothing is saved; the form is still there. */
  }
  if (saidYes(answer, lang)) {
    await save({ item: parsed.item, kind: parsed.kind, qty: parsed.qty, person: parsed.person });
    openStock(depthText(lang, 'stockSaved'));
    speak(depthText(lang, 'stockSaved'), lang);
  } else openStock(depthText(lang, 'stockNotSaved'));
  return true;
}

export async function stockByVoice() {
  try {
    const words = await listenOnce();
    if (!(await handleStockWords(words))) openStock(dt('stockUnclear'));
  } catch {
    openStock(dt('stockUnclear'));
  }
}

document.addEventListener('submit', async (e) => {
  if (e.target.id !== 'stockForm') return;
  e.preventDefault();
  const f = e.target.elements;
  const qty = Number(f.qty.value);
  if (!Number.isInteger(qty) || qty < 1) return;
  await save({ item: f.item.value, kind: f.kind.value, qty, person: f.person.value || null });
  openStock(dt('stockSaved'));
});
