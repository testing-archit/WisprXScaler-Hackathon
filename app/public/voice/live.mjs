// Talk to Saathi: a real-time spoken conversation with Gemini Live.
// The server mints a one-use token; the browser streams 16 kHz microphone PCM
// to Gemini and plays its 24 kHz voice back, stopping when she interrupts.
import { sheet, endMedia } from '../screens/frame.mjs';
import { latestByPerson } from '../register.mjs';
import { highestSeverity } from '../rules.config.mjs';
import { languagePack } from '../i18n/catalog.mjs';
import { state, space, escape, action, $ } from '../state.mjs';

const WS =
  'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContentConstrained?access_token=';
const copy = (en, hi) => (languagePack(state.language).code === 'hi' ? hi : en);

function registerContext() {
  const fields = ['name', 'village', 'month', 'systolic', 'diastolic', 'hb', 'weight', 'next', 'type'];
  const lines = latestByPerson(state.visits || [])
    .slice(0, 40)
    .map((v) => {
      const parts = fields.filter((f) => v[f] !== undefined && v[f] !== null && v[f] !== '').map((f) => f + ' ' + v[f]);
      const level = highestSeverity(v);
      if (level && level !== 'routine') parts.push('risk ' + level + (v.reviewed ? ' (ANM reviewed)' : ''));
      if (Array.isArray(v.symptoms) && v.symptoms.length) parts.push('symptoms ' + v.symptoms.join(', '));
      return '- ' + parts.join('; ');
    });
  const today = new Date().toISOString().slice(0, 10);
  return ('ASHA: ' + (state.worker || 'Sunita Kumari') + '. Today: ' + today + '.\n' + lines.join('\n')).slice(0, 7500);
}

const b64 = (bytes) => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};

export async function startLive() {
  endMedia();
  const token = state.session;
  let ws, micCtx, stream, outCtx, playAt = 0, closed = false;
  const playing = new Set();
  const lines = [];
  function show(status) {
    if (token !== state.session) return;
    sheet(
      copy('Talk to Saathi · Live', 'साथी से बात करें · लाइव'),
      '<p class="sub">' + escape(status) + '</p>' +
        '<div class="live-log" id="liveLog">' +
        lines.map((l) => '<p class="' + l.who + '"><b>' + (l.who === 'me' ? copy('You', 'आप') : 'Saathi') + ':</b> ' + escape(l.text) + '</p>').join('') +
        '</div><div class="actions">' + action('close', copy('End conversation', 'बातचीत खत्म करें'), 'stop', 'primary') + '</div>' +
        '<p class="src">' + copy('Powered by Gemini Live. Saathi helps you remember and plan; it does not save records or diagnose.', 'Gemini Live से संचालित। साथी याद दिलाने और योजना में मदद करता है; रिकॉर्ड सेव या निदान नहीं करता।') + '</p>',
      'live',
    );
    const log = $('liveLog');
    if (log) log.scrollTop = log.scrollHeight;
  }
  function say(who, text) {
    const last = lines[lines.length - 1];
    if (last && last.who === who) last.text += text;
    else lines.push({ who, text });
    const log = $('liveLog');
    if (!log) return;
    log.innerHTML = lines
      .map((l) => '<p class="' + l.who + '"><b>' + (l.who === 'me' ? copy('You', 'आप') : 'Saathi') + ':</b> ' + escape(l.text) + '</p>')
      .join('');
    log.scrollTop = log.scrollHeight;
  }
  function stopPlayback() {
    for (const src of playing) src.stop();
    playing.clear();
    playAt = 0;
  }
  function stop() {
    if (closed) return;
    closed = true;
    stopPlayback();
    stream?.getTracks().forEach((t) => t.stop());
    micCtx?.close().catch(() => {});
    outCtx?.close().catch(() => {});
    if (ws && ws.readyState <= 1) ws.close();
  }
  state.stopMic = stop;
  show(copy('Connecting…', 'जोड़ रहे हैं…'));
  try {
    const res = await fetch('/api/live?lang=' + state.language, {
      method: 'POST',
      headers: { 'X-Register': space },
      body: registerContext(),
    });
    if (!res.ok) throw Error('token');
    const { token: access, setup } = await res.json();
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
    });
    if (closed || token !== state.session) return stop();
    outCtx = new AudioContext({ sampleRate: 24000 });
    micCtx = new AudioContext({ sampleRate: 16000 });
    await micCtx.audioWorklet.addModule('/pcm.js');
    ws = new WebSocket(WS + encodeURIComponent(access));
    ws.onopen = () => ws.send(JSON.stringify({ setup }));
    ws.onmessage = async (e) => {
      const m = JSON.parse(typeof e.data === 'string' ? e.data : await e.data.text());
      if (m.setupComplete) {
        const source = micCtx.createMediaStreamSource(stream);
        const capture = new AudioWorkletNode(micCtx, 'capture');
        const mute = micCtx.createGain();
        mute.gain.value = 0;
        source.connect(capture).connect(mute).connect(micCtx.destination);
        capture.port.onmessage = (ev) => {
          if (!(ev.data instanceof Float32Array) || ws.readyState !== 1) return;
          const pcm = new Int16Array(ev.data.length);
          for (let i = 0; i < pcm.length; i++) pcm[i] = Math.max(-32768, Math.min(32767, ev.data[i] * 32768));
          ws.send(JSON.stringify({ realtimeInput: { audio: { data: b64(new Uint8Array(pcm.buffer)), mimeType: 'audio/pcm;rate=16000' } } }));
        };
        show(copy('Listening. Ask anything, e.g. “Kal kiske ghar jaana hai?”', 'सुन रहा हूँ। कुछ भी पूछिए, जैसे “कल किसके घर जाना है?”'));
        return;
      }
      const c = m.serverContent;
      if (!c) return;
      if (c.interrupted) stopPlayback();
      if (c.inputTranscription?.text) say('me', c.inputTranscription.text);
      if (c.outputTranscription?.text) say('saathi', c.outputTranscription.text);
      for (const part of c.modelTurn?.parts || []) {
        if (!part.inlineData?.data) continue;
        const raw = atob(part.inlineData.data);
        const pcm = new Int16Array(raw.length / 2);
        for (let i = 0; i < pcm.length; i++) pcm[i] = (raw.charCodeAt(2 * i) | (raw.charCodeAt(2 * i + 1) << 8)) << 16 >> 16;
        const buffer = outCtx.createBuffer(1, pcm.length, 24000);
        const ch = buffer.getChannelData(0);
        for (let i = 0; i < pcm.length; i++) ch[i] = pcm[i] / 32768;
        const src = outCtx.createBufferSource();
        src.buffer = buffer;
        src.connect(outCtx.destination);
        playAt = Math.max(playAt, outCtx.currentTime + 0.03);
        src.start(playAt);
        playAt += buffer.duration;
        playing.add(src);
        src.onended = () => playing.delete(src);
      }
    };
    ws.onclose = () => {
      if (!closed && token === state.session) show(copy('The conversation ended. Close and start again to continue.', 'बातचीत खत्म हो गई। फिर से शुरू करने के लिए बंद करें।'));
      stop();
    };
  } catch {
    stop();
    show(copy('Live conversation is unavailable. Check the microphone and connection.', 'लाइव बातचीत अभी उपलब्ध नहीं है। माइक्रोफ़ोन और इंटरनेट जाँचें।'));
  }
}
