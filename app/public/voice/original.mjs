import { record } from '../audio.mjs';
export async function browserOriginal(onLevel) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  let settle;
  const blob = new Promise((resolve) => (settle = resolve));
  const stop = await record(onLevel, (audio) => settle(audio), { stream });
  return {
    blob,
    track: stream.getAudioTracks()[0],
    finish() {
      stop();
    },
    cancel() {
      stop(true);
      settle(null);
    },
  };
}
