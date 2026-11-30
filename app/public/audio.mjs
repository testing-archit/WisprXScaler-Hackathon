import { languagePack, translated } from './i18n/catalog.mjs';
import { speakable } from './voice/natural.mjs';
export function encodeWav(parts) {
  const samples = parts.reduce((sum, part) => sum + part.length, 0);
  const buffer = new ArrayBuffer(44 + samples * 2),
    dv = new DataView(buffer);
  function label(pos, str) {
    for (let i = 0; i < str.length; i++) dv.setUint8(pos + i, str.charCodeAt(i));
  }
  label(0, 'RIFF');
  dv.setUint32(4, buffer.byteLength - 8, true);
  label(8, 'WAVEfmt ');
  dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true);
  dv.setUint16(22, 1, true);
  dv.setUint32(24, 16000, true);
  dv.setUint32(28, 32000, true);
  dv.setUint16(32, 2, true);
  dv.setUint16(34, 16, true);
  label(36, 'data');
  dv.setUint32(40, samples * 2, true);
  let i = 44;
  for (const part of parts)
    for (const x of part) {
      dv.setInt16(i, Math.max(-32768, Math.min(32767, x * 32768)), true);
      i += 2;
    }
  return new Blob([buffer], { type: 'audio/wav' });
}
// Record directly to the speech engine's 16 kHz PCM format, including offline.
export async function record(onLevel, onFinished, { stream: provided, preview } = {}) {
  if (!navigator.mediaDevices?.getUserMedia || !window.AudioWorkletNode) throw Error('microphone');
  const stream =
    provided ||
    (await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 },
    }));
  let ctx;
  try {
    ctx = new AudioContext({ sampleRate: 16000 });
    await ctx.audioWorklet.addModule('/pcm.js');
    await ctx.resume();
  } catch (err) {
    stream.getTracks().forEach((t) => t.stop());
    await ctx?.close();
    throw err;
  }
  const source = ctx.createMediaStreamSource(stream),
    capture = new AudioWorkletNode(ctx, 'capture');
  const mute = ctx.createGain();
  mute.gain.value = 0;
  source.connect(capture).connect(mute).connect(ctx.destination);
  const parts = [];
  let previewStart = 0,
    previewSamples = 0;
  let samples = 0,
    speech = 0,
    quiet = 0,
    finished = false,
    cancelled = false;
  function stop(cancel = false) {
    if (finished) return;
    finished = true;
    cancelled = cancel;
    source.disconnect();
    capture.port.postMessage('flush');
  }
  capture.port.onmessage = async (e) => {
    if (e.data === 'done') {
      stream.getTracks().forEach((t) => t.stop());
      capture.disconnect();
      await ctx.close();
      if (cancelled) return;
      onFinished(encodeWav(parts), speech > 0.18);
      return;
    }
    const pcm = e.data.subarray(0, Math.max(0, 180 * 16000 - samples));
    parts.push(pcm);
    samples += pcm.length;
    if (!pcm.length) return;
    const level = Math.sqrt(pcm.reduce((n, v) => n + v * v, 0) / pcm.length),
      delta = pcm.length / 16000;
    if (level > 0.012) {
      speech += delta;
      quiet = 0;
    } else quiet += delta;
    onLevel(level, samples / 16000);
    if (
      preview &&
      samples - previewSamples >= 6 * 16000 &&
      (quiet > 0.15 || samples - previewSamples >= 12 * 16000)
    ) {
      const blob = encodeWav(parts.slice(previewStart));
      previewStart = parts.length;
      previewSamples = samples;
      preview(blob, () => encodeWav(parts));
    }
    if (
      (speech > 0.35 &&
        quiet > Math.max(500, Number(localStorage.getItem('saathi-silence-ms')) || 2000) / 1000) ||
      (!speech && quiet > 12) ||
      samples / 16000 >= 180
    )
      stop();
  };
  return stop;
}
let speechRun = 0,
  playback,
  audioUrl,
  request;
export function stopReading() {
  speechRun++;
  window.speechSynthesis?.cancel();
  request?.abort();
  request = null;
  playback?.pause();
  playback = null;
  if (audioUrl) URL.revokeObjectURL(audioUrl);
  audioUrl = null;
}
let cloudReadback = false;
export function configureReadback(enabled) {
  cloudReadback = enabled;
}
const useCloud = (lang) =>
  cloudReadback &&
  navigator.onLine &&
  languagePack(lang).sarvamVoice &&
  localStorage.getItem('saathi-local') !== '1';

// Synthesised clips by language and text. The read-back asks for all of its
// sentences at once, so they play back to back instead of waiting on the
// network between fields, and repeated phrases are reused.
const clips = new Map();
function cloudClip(text, lang) {
  const key = lang + '|' + text;
  if (!clips.has(key)) {
    const pending = fetch('/api/readback?lang=' + lang + '&local=0', {
      method: 'POST',
      headers: { 'X-Register': localStorage.getItem('saathi-space') },
      body: text,
      signal: AbortSignal.timeout(15000),
    }).then((res) => {
      if (!res.ok) throw Error('Device readback');
      return res.blob();
    });
    pending.catch(() => clips.delete(key));
    clips.set(key, pending);
    if (clips.size > 120) clips.delete(clips.keys().next().value);
  }
  return clips.get(key);
}
export function prefetchSpeech(texts, lang) {
  if (!useCloud(lang)) return;
  for (const text of texts) if (text) cloudClip(speakable(text, lang), lang).catch(() => {});
}

// The most natural device voice for a language: network and neural voices
// first, then enhanced or premium ones, then any match.
function bestVoice(lang) {
  const locale = languagePack(lang).browserCode.toLowerCase();
  const tag = (v) => v.lang.toLowerCase().replace('_', '-');
  const voices = (window.speechSynthesis?.getVoices() || []).filter(
    (v) => tag(v).split('-')[0] === locale.split('-')[0],
  );
  const score = (v) =>
    (/natural|neural|online|google|wavenet|premium|enhanced|siri/i.test(v.name) ? 4 : 0) +
    (v.localService === false ? 2 : 0) +
    (tag(v) === locale ? 1 : 0) -
    (/compact|eloquence|espeak/i.test(v.name) ? 5 : 0);
  return voices.sort((a, b) => score(b) - score(a))[0];
}

export async function speak(rawText, lang, done) {
  stopReading();
  const token = speechRun;
  // Heard text spells out symbols and short forms; the screen keeps the original.
  const text = speakable(rawText, lang);
  const finish = () => {
    if (token === speechRun) {
      stopReading();
      done?.();
    }
  };
  document.getElementById('readbackText')?.remove();
  if (useCloud(lang)) {
    try {
      const blob = await cloudClip(text, lang);
      if (token !== speechRun) return;
      audioUrl = URL.createObjectURL(blob);
      playback = new Audio(audioUrl);
      playback.onended = finish;
      await playback.play();
      return;
    } catch {
      if (token !== speechRun) return;
    }
  }
  function showText() {
    if (token !== speechRun) return;
    const box = document.createElement('p');
    box.id = 'readbackText';
    box.className = 'voice-readback';
    box.setAttribute('role', 'status');
    box.textContent = rawText + ' · ' + translated(lang, 'largeReadback');
    (
      document.querySelector('dialog[open] #sheetBody') ||
      document.querySelector('dialog[open]') ||
      document.getElementById('main')
    ).prepend(box);
    if (done) setTimeout(finish, Math.max(1400, Math.min(4500, rawText.length * 70)));
  }
  const voice = bestVoice(lang);
  if (!voice) {
    showText();
    return;
  }
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = languagePack(lang).browserCode;
  utterance.voice = voice;
  utterance.onerror = showText;
  utterance.rate = 1;
  utterance.pitch = 1;
  utterance.onend = finish;
  speechSynthesis.speak(utterance);
}
