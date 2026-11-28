import test from 'node:test';
import assert from 'node:assert/strict';
import { splitRecording } from '../speech-chunks.mjs';
test('three-minute 16 kHz recording splits on quiet windows without dropping any samples', () => {
  const wav = Buffer.alloc(44 + 180 * 32000, 37);
  for (let i = 25 * 32000 + 44; i < 26 * 32000 + 44; i++) wav[i] = 0;
  const chunks = splitRecording(wav);
  assert.ok(chunks[0].length > 25 * 32000 && chunks[0].length <= 26 * 32000 + 44);
  assert.ok(
    chunks.every((c) => c.length < 30 * 32000 + 44 && c.readUInt32LE(40) === c.length - 44),
  );
  assert.deepEqual(Buffer.concat(chunks.map((c) => c.subarray(44))), wav.subarray(44));
});
