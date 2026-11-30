// Gemini text-to-speech for the film's narration and placeholder lines.
// Usage: node --env-file=.env tts.mjs <out.wav> <voiceName> <style prompt> <text>
// Reads GEMINI_API_KEY from the environment; writes 24 kHz mono 16-bit WAV.
import { writeFileSync } from 'node:fs';

const [out, voice, style, text] = process.argv.slice(2);
const model = process.env.GEMINI_TTS_MODEL || 'gemini-2.5-pro-preview-tts';
const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
  body: JSON.stringify({
    contents: [{ parts: [{ text: style ? `${style}\n\n${text}` : text }] }],
    generationConfig: {
      responseModalities: ['AUDIO'],
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } },
    },
  }),
});
const body = await res.json();
if (!res.ok) throw new Error(body.error?.message || res.status);
const part = body.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
if (!part) throw new Error('No audio returned: ' + JSON.stringify(body).slice(0, 300));
const pcm = Buffer.from(part.inlineData.data, 'base64');
const rate = Number(/rate=(\d+)/.exec(part.inlineData.mimeType)?.[1] || 24000);
const header = Buffer.alloc(44);
header.write('RIFF', 0); header.writeUInt32LE(36 + pcm.length, 4); header.write('WAVE', 8);
header.write('fmt ', 12); header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22);
header.writeUInt32LE(rate, 24); header.writeUInt32LE(rate * 2, 28); header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34);
header.write('data', 36); header.writeUInt32LE(pcm.length, 40);
writeFileSync(out, Buffer.concat([header, pcm]));
console.log(out, (pcm.length / 2 / rate).toFixed(2) + ' s');
