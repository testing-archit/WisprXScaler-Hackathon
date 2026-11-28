import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import net from 'node:net';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

test('isolated registers, idempotent sync, acknowledgement and durable restart', async () => {
  const data = await mkdtemp(path.join(os.tmpdir(), 'saathi-test-'));
  const listener = net.createServer();
  listener.listen(0, '127.0.0.1');
  await once(listener, 'listening');
  const port = listener.address().port;
  await new Promise((r) => listener.close(r));
  let server = null;
  async function start() {
    server = spawn(process.execPath, [new URL('../server.mjs', import.meta.url).pathname], {
      env: { ...process.env, PORT: String(port), DATA_DIR: data },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    await once(server.stdout, 'data');
  }
  async function stop() {
    if (server) {
      const done = once(server, 'exit');
      server.kill();
      await done;
      server = null;
    }
  }
  const space = crypto.randomUUID(),
    other = crypto.randomUUID();
  const request = (endpoint, method = 'GET', data, register = space) =>
    fetch('http://127.0.0.1:' + port + '/api/' + endpoint, {
      method,
      headers: { 'X-Register': register },
      body: data ? JSON.stringify(data) : undefined,
    });
  try {
    await start();
    const visit = {
      id: crypto.randomUUID(),
      person: 'home-1',
      confirmed: true,
      at: new Date().toISOString(),
      systolic: 142,
      diastolic: 92,
      symptoms: [],
    };
    assert.equal((await request('visits', 'POST', { ...visit, confirmed: false })).status, 422);
    assert.equal((await request('visits', 'POST', { ...visit, systolic: 80 })).status, 422);
    assert.equal((await (await request('visits')).json()).length, 30);
    assert.deepEqual(
      await Promise.all([1, 2].map(async () => (await request('visits', 'POST', visit)).status)),
      [200, 200],
    );
    assert.equal((await request('visits', 'POST', { ...visit, month: 5 })).status, 409);
    assert.equal((await request('review?id=' + visit.id, 'POST', undefined, other)).status, 404);
    assert.equal((await request('review?id=' + visit.id, 'POST')).status, 200);
    await stop();
    await start();
    const entries = await (await request('visits')).json();
    assert.equal(entries.length, 31);
    assert.equal(entries.find((v) => v.id === visit.id).reviewed, true);
    assert.equal((await (await request('visits', 'GET', undefined, other)).json()).length, 30);
  } finally {
    await stop();
    await rm(data, { recursive: true, force: true });
  }
});
