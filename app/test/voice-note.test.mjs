import test from 'node:test';
import assert from 'node:assert/strict';
import { toMono16k, RATE } from '../public/voice/voice-note.mjs';

test('voice notes are mixed to mono, resampled to 16 kHz and capped at 3 minutes', () => {
  // One second of stereo at 48 kHz: left +0.5, right -0.1.
  const left = new Float32Array(48000).fill(0.5);
  const right = new Float32Array(48000).fill(-0.1);
  const { samples, trimmed, seconds } = toMono16k([left, right], 48000);
  assert.equal(samples.length, RATE);
  assert.ok(Math.abs(samples[100] - 0.2) < 1e-6);
  assert.equal(trimmed, false);
  assert.equal(seconds, 1);
  // A 200-second note at 8 kHz is cut to 180 seconds at 16 kHz.
  const long = toMono16k([new Float32Array(8000 * 200)], 8000);
  assert.equal(long.samples.length, 180 * RATE);
  assert.equal(long.trimmed, true);
  // A ramp keeps its shape when upsampled.
  const ramp = toMono16k([Float32Array.from({ length: 8000 }, (_, i) => i / 8000)], 8000);
  assert.ok(Math.abs(ramp.samples[2001] - 1000.5 / 8000) < 1e-4);
});
