import { encodeWav } from '../audio.mjs';

// A voice note recorded elsewhere (a WhatsApp .opus or .ogg, an .m4a, .mp3 or
// .wav) becomes the 16 kHz mono PCM WAV the speech server accepts, so it goes
// through the same transcription, check and confirmation as a live recording.
export const MAX_SECONDS = 180;
export const RATE = 16000;

// Mono average of all channels, resampled by linear interpolation. Pure, so it
// can be tested without a browser.
export function toMono16k(channels, sampleRate, maxSeconds = MAX_SECONDS) {
  const length = channels[0]?.length || 0;
  const mono = new Float32Array(length);
  for (const ch of channels) for (let i = 0; i < length; i++) mono[i] += ch[i] / channels.length;
  const ratio = sampleRate / RATE;
  const outLength = Math.min(Math.floor(length / ratio), maxSeconds * RATE);
  const out = new Float32Array(outLength);
  for (let i = 0; i < outLength; i++) {
    const pos = i * ratio,
      left = Math.floor(pos),
      frac = pos - left;
    out[i] = mono[left] * (1 - frac) + (mono[Math.min(left + 1, length - 1)] ?? 0) * frac;
  }
  return { samples: out, trimmed: length / sampleRate > maxSeconds, seconds: length / sampleRate };
}

export async function voiceNoteToWav(file) {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  const context = new Ctx();
  try {
    const decoded = await context.decodeAudioData(await file.arrayBuffer());
    const channels = Array.from({ length: decoded.numberOfChannels }, (_, i) => decoded.getChannelData(i));
    const { samples, trimmed, seconds } = toMono16k(channels, decoded.sampleRate);
    return { blob: encodeWav([samples]), trimmed, seconds };
  } finally {
    context.close?.();
  }
}
