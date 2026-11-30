// Transcribe clips with Deepgram and score them against the script, so a
// dropped or garbled phrase is caught without listening.
// Usage: node --env-file=.env listen.mjs <lang: en|multi|hi> <expected text> <file.wav>
import { readFileSync } from 'node:fs';
const [lang, expected, file] = process.argv.slice(2);
const res = await fetch(`https://api.deepgram.com/v1/listen?model=nova-3&smart_format=true&language=${lang}`, {
  method: 'POST',
  headers: { Authorization: 'Token ' + process.env.DEEPGRAM_API_KEY, 'Content-Type': 'audio/wav' },
  body: readFileSync(file),
});
const body = await res.json();
if (!res.ok) throw new Error(JSON.stringify(body).slice(0, 200));
const heard = body.results.channels[0].alternatives[0].transcript;
const words = (s) => s.toLowerCase().normalize('NFC').replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean);
const want = words(expected);
const got = new Set(words(heard));
const hit = want.filter((w) => got.has(w)).length;
console.log(JSON.stringify({ file: file.split('/').pop(), match: +(hit / want.length).toFixed(2), heard }));
