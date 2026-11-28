import {
  registrationFields,
  menstrualDate,
  gestation,
  validRegistration,
} from '../registration.mjs';
import { spokenNumber } from '../i18n/numbers.mjs';
import { commandFor } from '../voice/commands.mjs';
import { sheet, closeSheet, endMedia } from './frame.mjs';
import { state, ui, escape, action, idkey, toast } from '../state.mjs';
import { workers } from '../register.mjs';
import { put } from '../storage.mjs';
import { sync } from '../sync.mjs';
import { speak } from '../audio.mjs';
import { listenOnce } from '../voice/one-shot.mjs';
let draft, index, voice;
const keys = Object.keys(registrationFields);
export function registration() {
  endMedia();
  draft = {
    id: crypto.randomUUID(),
    at: new Date().toISOString(),
    worker: state.worker || workers[0],
  };
  index = 0;
  voice = false;
  draw();
}
function draw() {
  const key = keys[index],
    title = key ? ui(registrationFields[key]) : ui('checkRegistration');
  const row = (label, val) => '<p><strong>' + escape(label) + '</strong> ' + escape(val) + '</p>';
  const labels = Object.entries({ ...registrationFields, edd: 'edd', month: 'pregnancyMonth' });
  const summary = labels
    .filter(([k]) => draft[k] != null && draft[k] !== '')
    .map(([k, label]) => [
      ui(label),
      typeof draft[k] === 'boolean' ? ui(draft[k] ? 'yesValue' : 'noValue') : String(draft[k]),
    ]);
  const html = key
    ? '<input id="registrationInput" maxlength="90" value="' +
      escape(draft[key] ?? '') +
      '"><div class="actions">' +
      action('regMic', ui('voiceInput'), 'mic') +
      action('regNext', ui('continueStep'), 'arrow') +
      (!['name', 'village'].includes(key) ? action('regSkip', ui('skip')) : '') +
      '</div>'
    : summary.map(([l, v]) => row(l, v)).join('') +
      action('regConfirm', ui('confirm'), 'check', 'primary') +
      action('regMic', ui('voiceInput'), 'mic');
  sheet(title, html, 'registration');
  async function hear() {
    try {
      const words = await listenOnce();
      if (state.stage === 'registration') await answer(words);
    } catch {
      if (state.stage === 'registration') toast(ui('retryClear'));
    }
  }
  async function answer(raw, skip = false) {
    const cmd = commandFor(raw, state.language);
    if (cmd === 'stop') {
      closeSheet();
      return;
    }
    if (cmd === 'back') {
      index = Math.max(0, index - 1);
      draw();
      return;
    }
    if (!key) {
      if (cmd === 'yes') await save();
      else if (cmd === 'no') {
        index = 0;
        draw();
      }
      return;
    }
    let val = String(raw).trim();
    if (skip || cmd === 'skip') {
      if (['name', 'village'].includes(key)) return;
      val = null;
    } else if (key === 'lmp') val = menstrualDate(val, state.language);
    else if (['age', 'previous'].includes(key)) val = spokenNumber(val, state.language);
    else if (['caesarean', 'stillbirth', 'miscarriage'].includes(key))
      val = cmd === 'yes' ? true : cmd === 'no' ? false : null;
    if (!skip && cmd !== 'skip' && (val == null || val === '')) {
      toast(ui('checkTheRecordedDetails'));
      return;
    }
    const candidate = { ...draft, [key]: val };
    if (
      !validRegistration({
        ...candidate,
        name: candidate.name || '—',
        village: candidate.village || '—',
      })
    ) {
      toast(ui('checkTheRecordedDetails'));
      return;
    }
    draft = candidate;
    if (key === 'lmp') {
      delete draft.edd;
      delete draft.month;
      if (val) Object.assign(draft, gestation(val));
    }
    index++;
    draw();
  }
  async function save() {
    if (!validRegistration(draft)) return;
    await put(idkey('registration', draft.id), { ...draft, hi: draft.name, confirmed: true });
    closeSheet();
    await sync();
    toast(ui('registrationSaved'));
    speak(ui('registrationSaved'), state.language);
  }
  const bind = (act, cb) =>
    document.querySelector('[data-act="' + act + '"]')?.addEventListener('click', cb);
  bind('regMic', () => {
    voice = true;
    hear();
  });
  bind('regNext', () => answer(document.getElementById('registrationInput').value));
  bind('regSkip', () => answer('', true));
  bind('regConfirm', save);
  if (voice)
    speak(
      key ? title : summary.map((r) => r.join(' ')).join('. ') + '. ' + ui('confirmPrompt'),
      state.language,
      hear,
    );
}
