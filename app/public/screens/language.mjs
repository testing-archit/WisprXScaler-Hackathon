import { choices, languagePack, translated } from '../i18n/catalog.mjs';
import { speak, stopReading } from '../audio.mjs';
import { icon } from '../icons.mjs';
export function chooseLanguage(current, select) {
  const dialog = document.createElement('dialog');
  dialog.className = 'language-picker';
  const title = document.createElement('h1');
  title.textContent = translated(current, 'chooseLanguage');
  dialog.append(title);
  const grid = document.createElement('div');
  grid.className = 'language-grid';
  let recognition;
  function finish(code) {
    recognition?.abort();
    stopReading();
    dialog.close();
    dialog.remove();
    select(code);
  }
  for (const [code, pack] of choices) {
    const row = document.createElement('div'),
      pick = document.createElement('button'),
      preview = document.createElement('button');
    pick.textContent = pack.name;
    pick.lang = pack.browserCode;
    if (pack.dialect) {
      const small = document.createElement('small');
      small.textContent = translated(current, 'usesSpeech', { language: pack.baseName });
      pick.append(small);
    }
    pick.dataset.language = code;
    pick.onclick = () => finish(code);
    preview.innerHTML = icon('sound');
    preview.setAttribute('aria-label', translated(current, 'readAloud') + ' · ' + pack.name);
    preview.onclick = () => speak(pack.name, code);
    row.append(pick, preview);
    grid.append(row);
  }
  const listen = document.createElement('button'),
    status = document.createElement('p');
  listen.textContent = translated(current, 'sayLanguage');
  status.setAttribute('role', 'status');
  listen.onclick = () => {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) {
      status.textContent = translated(current, 'noBrowser');
      return;
    }
    recognition?.abort();
    recognition = new Recognition();
    recognition.lang = languagePack(current).browserCode;
    recognition.onresult = (e) => {
      const text = e.results[0][0].transcript.toLowerCase().trim();
      for (const [code, pack] of choices) {
        const names = [
          pack.name,
          code,
          ...['en', current, 'hi'].map((locale) =>
            new Intl.DisplayNames([languagePack(locale).browserCode], { type: 'language' }).of(
              code === 'od' ? 'or' : code,
            ),
          ),
        ];
        if (names.some((n) => n?.toLowerCase() === text)) {
          finish(code);
          return;
        }
      }
      status.textContent = translated(current, 'retryClear');
    };
    recognition.onerror = () => (status.textContent = translated(current, 'noBrowser'));
    recognition.start();
  };
  dialog.oncancel = (e) => e.preventDefault();
  const silence = document.createElement('label'),
    time = document.createElement('input');
  silence.textContent = translated(current, 'pauseForTwoSecondsToFinish') + ' (s)';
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
  dialog.append(listen, status, grid, silence);
  document.body.append(dialog);
  dialog.showModal();
}
