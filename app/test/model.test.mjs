import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { ensureModel } from '../whisper-model.mjs';

test('simultaneous first transcriptions share a download and an incomplete model is safe to retry', async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'saathi-model-test-'));
  const override = process.env.WHISPER_MODEL;
  delete process.env.WHISPER_MODEL;
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    calls++;
    await new Promise((resolve) => setTimeout(resolve, 20));
    return new Response('incomplete download');
  });
  try {
    const pair = await Promise.allSettled([ensureModel(dir), ensureModel(dir)]);
    assert.ok(pair.every((r) => r.status === 'rejected'));
    assert.equal(calls, 1);
    assert.deepEqual(await readdir(path.join(dir, 'models')), []);
    await assert.rejects(ensureModel(dir), /Invalid speech model/);
    assert.equal(calls, 2);
  } finally {
    if (override !== undefined) process.env.WHISPER_MODEL = override;
    await rm(dir, { recursive: true, force: true });
  }
});
