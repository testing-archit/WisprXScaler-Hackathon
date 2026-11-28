import { get, put } from '../storage.mjs';
import { api } from '../sync.mjs';
import { state, idkey, ui } from '../state.mjs';
export async function showTranslation(visit) {
  const target = document.getElementById('translatedText');
  if (!target || !visit.transcript || visit.language === state.language) return;
  const code = state.language,
    cache = idkey('translation', visit.id + '/' + code);
  try {
    let text = await get(cache);
    if (!text && state.providers.sarvam && navigator.onLine) {
      const result = await api(
        'translate?from=' + encodeURIComponent(visit.language) + '&to=' + encodeURIComponent(code),
        { method: 'POST', body: visit.transcript },
      );
      text = result.text;
      await put(cache, text);
    }
    if (!text && !state.providers.sarvam && target.isConnected)
      target.textContent = ui('keyMissingTranslation');
    if (text && target.isConnected) target.textContent = ui('translation') + ' · ' + text;
  } catch {
    if (target.isConnected)
      target.textContent = ui('actionCouldNotFinishCheckTheConnectionAndRetry');
  }
}
