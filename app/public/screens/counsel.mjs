import { counsellingFor, counsellingText, counsellingSource } from '../counselling.mjs';
import { depthText } from '../i18n/depth.mjs';
import { state, escape, action, label, person, when, idkey } from '../state.mjs';
import { sheet } from './frame.mjs';
import { speak } from '../audio.mjs';
import { api } from '../sync.mjs';
import { get, put } from '../storage.mjs';
import { visitsOf } from './mother.mjs';

const dt = (key, values) => depthText(state.language, key, values);
const name = (h) => label(h).split(' ')[0];

// Which messages were played to her, and when, kept on the device.
const logKey = (id) => 'saathi-counselled/' + id;
export function counselLog(id) {
  try {
    return JSON.parse(localStorage.getItem(logKey(id)) || '{}');
  } catch {
    return {};
  }
}
function markPlayed(id, message) {
  const log = counselLog(id);
  log[message] = new Date().toISOString();
  localStorage.setItem(logKey(id), JSON.stringify(log));
}

// Hindi and English are written for the purpose; other languages go through
// the server's translation when it has a key, cached per language.
async function textIn(message, lang, h) {
  const base = counsellingText(message, lang, name(h));
  if (['hi', 'en'].includes(lang) || !state.providers.sarvam || !navigator.onLine) return base;
  const cache = idkey('counsel', message + '/' + lang + '/' + h.id);
  const saved = await get(cache);
  if (saved) return saved;
  try {
    const { text } = await api('translate?from=en&to=' + encodeURIComponent(lang), {
      method: 'POST',
      body: base,
    });
    await put(cache, text);
    return text;
  } catch {
    return base;
  }
}

let current = { id: null, items: [] };
export async function openCounsel(personId, autoplay = false) {
  const h = person(personId);
  if (!h) return;
  const lang = state.dictation;
  const ids = counsellingFor(visitsOf(personId), h);
  current = { id: personId, items: ids.map((m) => ({ m, text: counsellingText(m, lang, name(h)) })) };
  draw(h);
  for (const item of current.items) item.text = await textIn(item.m, lang, h);
  if (current.id === personId) draw(h);
  if (autoplay) playAll();
}

function draw(h) {
  const log = counselLog(h.id);
  sheet(
    escape(dt('counselTitle', { name: label(h) })),
    '<p class="sub">' +
      escape(dt('counselHint')) +
      '</p><div class="actions">' +
      action('counselAll', dt('playAll'), 'play', 'primary') +
      '</div><ol class="counsel-list">' +
      current.items
        .map(
          ({ m, text }) =>
            '<li class="counsel-item" id="counsel-' +
            m +
            '"><p>' +
            escape(text) +
            '</p><div class="counsel-foot">' +
            '<button type="button" class="secondary" data-act="counselOne" data-id="' +
            m +
            '">' +
            escape(dt('play')) +
            '</button>' +
            (log[m] ? '<small>✓ ' + escape(dt('played', { time: when(log[m]) })) + '</small>' : '') +
            '</div></li>',
        )
        .join('') +
      '</ol><p class="source">' +
      escape(counsellingSource) +
      '</p>',
    'counsel',
  );
}

function playItem(index, then) {
  const item = current.items[index];
  if (!item) return then?.();
  document.querySelectorAll('.counsel-item').forEach((el) => el.classList.remove('reading-field'));
  document.getElementById('counsel-' + item.m)?.classList.add('reading-field');
  speak(item.text, state.dictation, () => {
    markPlayed(current.id, item.m);
    then?.();
  });
}
export function playOne(message) {
  playItem(
    current.items.findIndex((i) => i.m === message),
    () => draw(person(current.id)),
  );
}
export function playAll() {
  const step = (i) => (i < current.items.length ? playItem(i, () => step(i + 1)) : draw(person(current.id)));
  step(0);
}
