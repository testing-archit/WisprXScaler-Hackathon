import { choices, languagePack, translated } from '../i18n/catalog.mjs';
import { record, stopReading } from '../audio.mjs';
import { icon } from '../icons.mjs';

const display = new Intl.DisplayNames(['en'], { type: 'language' });
const dialectNames = { awa: 'Awadhi', bho: 'Bhojpuri', mag: 'Magahi', hne: 'Chhattisgarhi',
  mwr: 'Rajasthani / Marwari', bgc: 'Haryanvi', tcy: 'Tulu' };
const languages = [...choices].map(([code, pack]) => ({
  code, pack, english: dialectNames[code] || display.of(code === 'od' ? 'or' : code),
}));
function normalize(text) {
  return text.normalize('NFKC').toLocaleLowerCase().replace(/[\p{P}]+/gu, ' ').trim();
}
function matchLanguage({ detected, text = '' }) {
  const named = languages.find(({ pack, english }) =>
    [pack.name, english].some((name) => normalize(text) === normalize(name)));
  if (named) return named.code;
  const code = detected?.toLowerCase().split(/[-_]/)[0];
  return code === 'or' ? 'od' : choices.has(code) ? code : null;
}

export function chooseLanguage(current, select) {
  if (document.querySelector('.language-picker[open]')) return;
  stopReading();
  const hindi = languagePack(current).code === 'hi';
  const copy = (en, hi) => hindi ? hi : en;
  const dialog = document.createElement('dialog');
  dialog.className = 'language-picker';
  dialog.setAttribute('aria-labelledby', 'welcome-title');
  dialog.innerHTML = `
    <section class="welcome-card">
      <div class="welcome-brand"><span>${icon('leaf')}</span>ASHA Saathi</div>
      <div class="welcome-art" aria-hidden="true">
        <div class="welcome-wave"></div><div class="welcome-mic">${icon('mic')}</div><div class="welcome-wave"></div>
      </div>
      <h1 id="welcome-title"></h1>
      <p class="welcome-instruction"></p>
      <button class="welcome-speak" type="button"></button>
      <p class="welcome-status" role="status" aria-live="polite"></p>
      <div class="welcome-divider"><span></span></div>
      <details class="welcome-choices">
        <summary>${icon('globe')}<span></span>${icon('chev')}</summary>
        <div class="welcome-menu"><input type="search" autocomplete="off"><div class="welcome-list"></div></div>
      </details>
    </section>`;
  const find = (s) => dialog.querySelector(s);
  find('h1').textContent = translated(current, 'chooseLanguage');
  find('.welcome-instruction').textContent = copy(
    'Speak a short sentence. We’ll open your register in the language we hear.',
    'अपनी भाषा में एक वाक्य बोलें। हम भाषा पहचानकर आपका रजिस्टर खोलेंगे।');
  for (const wave of dialog.querySelectorAll('.welcome-wave')) {
    for (const height of [5, 10, 6, 16, 26, 12, 32, 18, 40, 24]) {
      const bar = document.createElement('i');
      bar.style.height = height + 'px';
      wave.append(bar);
    }
  }
  const speak = find('.welcome-speak'), status = find('.welcome-status');
  const menu = find('details'), search = find('input'), list = find('.welcome-list');
  find('.welcome-divider span').textContent = copy('or', 'या');
  find('summary span').textContent = copy('Browse languages', 'भाषा सूची खोलें · Browse languages');
  search.placeholder = copy('Search languages…', 'भाषा खोजें · Search languages…');
  search.setAttribute('aria-label', search.placeholder);
  let session = 0, stopMic, request;
  function phase(value, message = '') {
    dialog.dataset.phase = value;
    const labels = {
      idle: copy('Speak to start', 'बोलकर शुरू करें · Speak to start'),
      permission: copy('Allow microphone access…', 'माइक्रोफ़ोन की अनुमति दें…'),
      listening: copy('Finish speaking', 'बोलना पूरा हुआ'),
      detecting: copy('Detecting language…', 'भाषा पहचान रहे हैं…'),
    };
    speak.innerHTML = icon(value === 'listening' ? 'stop' : 'mic');
    speak.append(labels[value]);
    speak.disabled = value === 'permission' || value === 'detecting';
    status.textContent = message;
  }
  function cancel() {
    session++;
    stopMic?.(true);
    stopMic = undefined;
    request?.abort();
    phase('idle');
  }
  function finish(code) {
    cancel();
    dialog.close();
    dialog.remove();
    select(code);
  }
  function showLanguages() {
    list.replaceChildren();
    const needle = normalize(search.value);
    for (const { code, pack, english } of languages) {
      if (!normalize([pack.name, english, code].join(' ')).includes(needle)) continue;
      const button = document.createElement('button');
      const name = document.createElement('span');
      name.lang = pack.browserCode;
      name.textContent = pack.name;
      button.append(name);
      if (english !== pack.name) {
        const gloss = document.createElement('small');
        gloss.textContent = english;
        button.append(gloss);
      }
      button.dataset.language = code;
      button.onclick = () => finish(code);
      list.append(button);
    }
    if (!list.children.length) list.textContent = copy('No matching languages', 'कोई भाषा नहीं मिली');
  }
  search.oninput = showLanguages;
  menu.ontoggle = () => {
    if (menu.open) {
      cancel();
      search.focus();
    }
  };
  function retry(message) {
    phase('idle', message + ' ' + copy('Try again or browse languages below.', 'फिर बोलें या नीचे सूची से चुनें।'));
  }
  speak.onclick = async () => {
    if (stopMic) { stopMic(); return; }
    cancel();
    menu.open = false;
    if (!navigator.onLine) {
      retry(copy('Voice detection needs a connection to the app.', 'आवाज़ पहचानने के लिए ऐप से कनेक्शन चाहिए।'));
      return;
    }
    const token = session;
    phase('permission');
    try {
      const stop = await record((_, seconds) => { if (seconds >= 8) stopMic?.(); }, async (blob, heard) => {
        if (session !== token) return;
        stopMic = undefined;
        if (!heard) { retry(translated(current, 'retryClear')); return; }
        phase('detecting', copy('First use may take longer while the speech model loads.', 'पहली बार मॉडल लोड होने में समय लग सकता है।'));
        request = new AbortController();
        try {
          const local = localStorage.getItem('saathi-local') === '1';
          const res = await fetch('/api/speech?lang=auto&local=' + Number(local), {
            method: 'POST', headers: { 'X-Register': localStorage.getItem('saathi-space') },
            body: blob, signal: AbortSignal.any([request.signal, AbortSignal.timeout(345000)]),
          });
          if (session !== token) return;
          if (res.status === 422) { retry(translated(current, 'retryClear')); return; }
          if (!res.ok) throw Error();
          const code = matchLanguage(await res.json());
          if (session !== token) return;
          if (code) finish(code);
          else retry(copy('We couldn’t match that language.', 'भाषा पहचान में नहीं आई।'));
        } catch {
          if (session === token) retry(copy('The speech service is unavailable.', 'आवाज़ पहचानने की सेवा उपलब्ध नहीं है।'));
        }
      });
      if (session !== token) { stop(true); return; }
      stopMic = stop;
      phase('listening', copy('Listening… pause after one sentence.', 'सुन रहे हैं… एक वाक्य के बाद रुकें।'));
    } catch {
      if (session === token) retry(copy('Microphone access is unavailable.', 'माइक्रोफ़ोन की अनुमति नहीं मिली।'));
    }
  };
  dialog.oncancel = (e) => {
    e.preventDefault();
    if (menu.open) { menu.open = false; find('summary').focus(); }
    cancel();
  };
  const silence = document.createElement('label'),
    time = document.createElement('input');
  silence.className = 'welcome-silence';
  silence.textContent = translated(current, 'silenceSeconds');
  time.type = 'number';
  time.min = '0.5';
  time.max = '10';
  time.step = '0.5';
  time.value = (Number(localStorage.getItem('saathi-silence-ms')) || 2000) / 1000;
  time.onchange = () => {
    if (time.validity.valid && time.value)
      localStorage.setItem('saathi-silence-ms', String(Number(time.value) * 1000));
  };
  silence.append(time);
  find('.welcome-card').append(silence);
  phase('idle');
  showLanguages();
  document.body.append(dialog);
  dialog.showModal();
  find('h1').tabIndex = -1;
  find('h1').focus({ preventScroll: true });
}
