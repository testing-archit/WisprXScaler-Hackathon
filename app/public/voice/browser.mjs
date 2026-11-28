import { languagePack } from '../i18n/catalog.mjs';
export const recognitionConstructor = () =>
  window.SpeechRecognition || window.webkitSpeechRecognition;
export function recognize(code, { interim, result, observed, failed, track, silenceMs = 2000 }) {
  const Recognition = recognitionConstructor();
  const recognition = new Recognition();
  recognition.lang = languagePack(code).browserCode;
  recognition.continuous = true;
  recognition.interimResults = true;
  let cancelled = false,
    completed = false,
    text = '',
    unclear = false,
    silence;
  const max = setTimeout(() => recognition.stop(), 180000);
  function clean() {
    clearTimeout(max);
    clearTimeout(silence);
  }
  recognition.onresult = (event) => {
    const results = Array.from(event.results);
    text = results
      .filter((r) => r.isFinal)
      .map((r) => r[0].transcript)
      .join(' ')
      .trim();
    unclear = results.some(
      (r) => r.isFinal && Number.isFinite(r[0].confidence) && r[0].confidence < 0.45,
    );
    if (text && !unclear) observed?.(text);
    interim(results.map((r) => r[0].transcript).join(' '));
    clearTimeout(silence);
    silence = setTimeout(() => recognition.stop(), silenceMs);
  };
  recognition.onerror = (event) => {
    clean();
    if (!cancelled && !completed) {
      completed = true;
      failed(event.error);
    }
  };
  recognition.onend = () => {
    clean();
    if (cancelled || completed) return;
    completed = true;
    if (!text || unclear) failed('no-speech');
    else result(text);
  };
  try {
    if (track) recognition.start(track);
    else recognition.start();
  } catch (error) {
    clean();
    throw error;
  }
  return (cancel) => {
    cancelled = !!cancel;
    clean();
    if (cancel) recognition.abort();
    else recognition.stop();
  };
}
