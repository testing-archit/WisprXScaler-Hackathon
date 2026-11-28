import { get, put } from '../storage.mjs';
import { state, space, idkey, ui } from '../state.mjs';
export async function caseAudio(visit) {
  const target = document.getElementById('caseAudio');
  if (!target) return;
  try {
    let blob = visit.originalAudio || (await get(idkey('original', visit.id)));
    if (!blob && visit.hasAudio) {
      const res = await fetch('/api/audio?id=' + encodeURIComponent(visit.id), {
        headers: { 'X-Register': space },
      });
      if (res.ok) {
        blob = await res.blob();
        await put(idkey('original', visit.id), blob);
      }
    }
    if (!target.isConnected) return;
    if (!blob) {
      target.textContent = ui('audioUnavailable');
      return;
    }
    if (state.recordingUrl) URL.revokeObjectURL(state.recordingUrl);
    state.recordingUrl = URL.createObjectURL(blob);
    const player = new Audio(state.recordingUrl);
    player.controls = true;
    player.setAttribute('aria-label', ui('audioRecording'));
    target.append(player);
  } catch {
    target.textContent = ui('audioUnavailable');
  }
}
