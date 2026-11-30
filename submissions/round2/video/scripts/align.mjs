// Finds where each recorded clip sits in a mix, by correlating 10 ms
// loudness envelopes, to measure drift between the mix and the video clock.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
export function envelope(file, rate = 100) {
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', '8000', '-f', 's16le', '-'], { maxBuffer: 1 << 30 });
  const pcm = new Int16Array(raw.buffer, raw.byteOffset, raw.length / 2);
  const hop = 8000 / rate;
  const env = new Float32Array(Math.floor(pcm.length / hop));
  for (let i = 0; i < env.length; i++) {
    let s = 0;
    for (let j = 0; j < hop; j++) s += Math.abs(pcm[i * hop + j]);
    env[i] = s / hop;
  }
  return env;
}
export function locate(mixEnv, clipEnv, expected, window = 12, rate = 100) {
  const c = clipEnv.slice(0, Math.min(clipEnv.length, 3 * rate));
  const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  const cm = mean(c);
  let best = -Infinity, at = 0;
  const lo = Math.max(0, Math.round((expected - window) * rate));
  const hi = Math.min(mixEnv.length - c.length, Math.round((expected + window) * rate));
  for (let k = lo; k <= hi; k++) {
    let s = 0, n1 = 0, n2 = 0;
    const seg = mixEnv.subarray(k, k + c.length);
    const sm = mean(seg);
    for (let i = 0; i < c.length; i++) {
      const a = c[i] - cm, b = seg[i] - sm;
      s += a * b; n1 += a * a; n2 += b * b;
    }
    const r = s / Math.sqrt(n1 * n2 + 1e-9);
    if (r > best) { best = r; at = k; }
  }
  return { time: at / rate, score: best };
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const [mixFile, logFile, voiceDir] = process.argv.slice(2);
  const log = JSON.parse(readFileSync(logFile));
  const off = log.find((l) => l.what === 'mixStarted').offset;
  const mix = envelope(mixFile);
  for (const l of log.filter((l) => l.what === 'clip' && l.name.endsWith('.wav'))) {
    const exp = l.t - off;
    const r = locate(mix, envelope(voiceDir + '/' + l.name), exp);
    console.log(l.name, 'video', l.t, 'expected', exp.toFixed(2), 'found', r.time.toFixed(2), 'drift', (r.time - exp).toFixed(2), 'r', r.score.toFixed(2));
  }
}
