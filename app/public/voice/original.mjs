import { record } from '../audio.mjs';
export async function browserOriginal(onLevel) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  let settle;
  const blob = new Promise((resolve) => (settle = resolve));
  const stop = await record(onLevel, (audio) => settle(audio), { stream });
  let preserving = false;
  return {
    blob,
    track: stream.getAudioTracks()[0],
    finish() {
      preserving = true;
      stop();
    },
    cancel() {
      if (preserving) return;
      stop(true);
      settle(null);
    },
  };
}
