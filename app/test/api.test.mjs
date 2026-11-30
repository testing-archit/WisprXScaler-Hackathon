import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import net from 'node:net';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { seedHistory } from '../public/seed-history.mjs';
import { seedStock } from '../public/stock.mjs';
import { seedFp } from '../public/fp.mjs';
import { workers, households } from '../public/register.mjs';

// 30 latest seeded visits plus the earlier antenatal history.
const seeded = 30 + seedHistory().length;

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
    assert.equal((await (await request('visits')).json()).length, seeded);
    assert.deepEqual(
      await Promise.all([1, 2].map(async () => (await request('visits', 'POST', visit)).status)),
      [200, 200],
    );
    assert.equal((await request('visits', 'POST', { ...visit, month: 5 })).status, 409);
    assert.equal((await request('review?id=' + visit.id, 'POST', undefined, other)).status, 404);
    assert.equal((await request('review?id=' + visit.id, 'POST')).status, 200);
    const endpoint = 'follow-up?id=' + visit.id;
    const task = { action: 'Check in after the visit', due: '2026-11-30' };
    assert.equal((await request(endpoint, 'POST', { ...task, due: '2026-11-31' })).status, 422);
    assert.equal((await request(endpoint, 'POST', task, other)).status, 404);
    for (let attempt = 0; attempt < 2; attempt++)
      assert.equal((await request(endpoint, 'POST', task)).status, 200);
    assert.equal((await request(endpoint, 'POST', { ...task, action: 'Another task' })).status, 409);
    const now = new Date().toISOString(),
      row = {
        id: crypto.randomUUID(),
        confirmed: true,
        name: 'Demo Blossom',
        worker: 'Sunita Kumari',
        at: now,
        village: 'Practice',
      };
    assert.equal((await request('households', 'POST', { ...row, confirmed: false })).status, 422);
    for (let i = 0; i < 2; i++)
      assert.equal((await request('households', 'POST', row)).status, 200);
    assert.equal((await (await request('households')).json()).length, 1);
    assert.equal((await (await request('households', 'GET', undefined, other)).json()).length, 0);
    for (const status of ['referred', 'reached', 'referred'])
      assert.equal(
        (await request('referrals', 'POST', { confirmed: true, visitId: visit.id, status })).status,
        200,
      );
    const audio = Buffer.alloc(44 + 3200);
    audio.write('RIFF');
    audio.writeUInt32LE(audio.length - 8, 4);
    audio.write('WAVEfmt ', 8);
    audio.writeUInt32LE(16, 16);
    audio.writeUInt16LE(1, 20);
    audio.writeUInt16LE(1, 22);
    audio.writeUInt32LE(16000, 24);
    audio.writeUInt32LE(32000, 28);
    audio.writeUInt16LE(2, 32);
    audio.writeUInt16LE(16, 34);
    audio.write('data', 36);
    audio.writeUInt32LE(3200, 40);
    const audioUrl = 'http://127.0.0.1:' + port + '/api/audio?id=' + visit.id;
    for (let i = 0; i < 2; i++)
      assert.equal(
        (await fetch(audioUrl, { method: 'POST', headers: { 'X-Register': space }, body: audio }))
          .status,
        200,
      );
    assert.equal((await fetch(audioUrl, { headers: { 'X-Register': other } })).status, 404);
    assert.deepEqual(
      Buffer.from(
        await (await fetch(audioUrl, { headers: { 'X-Register': space } })).arrayBuffer(),
      ),
      audio,
    );
    // Medicine stock: seeded ledger, idempotent entries, checked input, isolation.
    const seededStock = seedStock(workers, households).length;
    assert.equal((await (await request('stock')).json()).length, seededStock);
    const stockEntry = { id: crypto.randomUUID(), worker: 'Sunita Kumari', item: 'ifa', kind: 'given', qty: 30, person: 'home-1', at: new Date().toISOString(), confirmed: true };
    for (let i = 0; i < 2; i++) assert.equal((await request('stock', 'POST', stockEntry)).status, 200);
    assert.equal((await request('stock', 'POST', { ...stockEntry, qty: 31 })).status, 409);
    assert.equal((await request('stock', 'POST', { ...stockEntry, id: crypto.randomUUID(), item: 'paracetamol' })).status, 422);
    assert.equal((await (await request('stock', 'GET', undefined, other)).json()).length, seededStock);
    const seededFp = seedFp(households).length;
    assert.equal((await (await request('fp')).json()).length, seededFp);
    const fpEntry = { id: crypto.randomUUID(), person: 'home-1', worker: 'Sunita Kumari', method: 'ppiucd', kind: 'planned', at: new Date().toISOString(), confirmed: true };
    for (let i = 0; i < 2; i++) assert.equal((await request('fp', 'POST', fpEntry)).status, 200);
    assert.equal((await request('fp', 'POST', { ...fpEntry, method: 'antara' })).status, 409);
    assert.equal((await request('fp', 'POST', { ...fpEntry, id: crypto.randomUUID(), method: 'magic' })).status, 422);
    const growth = await (await request('growth')).json();
    const child = growth.find((g) => g.kind === 'child');
    assert.ok(child && growth.filter((g) => g.kind === 'weight').length >= 40);
    const weighing = { id: crypto.randomUUID(), kind: 'weight', childId: child.id, worker: child.worker, weight: 9.2, at: new Date().toISOString(), confirmed: true };
    for (let i = 0; i < 2; i++) assert.equal((await request('growth', 'POST', weighing)).status, 200);
    assert.equal((await request('growth', 'POST', { ...weighing, weight: 9.3 })).status, 409);
    assert.equal((await request('growth', 'POST', { ...weighing, id: crypto.randomUUID(), childId: 'nobody' })).status, 422);
    assert.equal((await request('growth', 'POST', { ...weighing, id: crypto.randomUUID(), childId: 'baby-' + 'demo-mr-6', weight: 2.9 })).status, 200);
    await stop();
    await start();
    const entries = await (await request('visits')).json();
    assert.equal(entries.length, seeded + 1);
    assert.equal((await (await request('stock')).json()).length, seededStock + 1);
    assert.equal(entries.find((v) => v.id === visit.id).referral, 'reached');
    const entry = entries.find((v) => v.id === visit.id);
    assert.equal(entry.evaluation.highestSeverity, 'prompt_review');
    assert.equal(entry.followUp.action, task.action);
    assert.equal(entry.followUp.completedAt, null);
    // A completion made offline keeps its device time; a future time is replaced.
    const closedAt = new Date(Date.now() - 1000).toISOString();
    assert.equal(
      (await request('follow-up/complete?id=' + visit.id, 'POST', { at: closedAt })).status,
      200,
    );
    assert.equal((await request('follow-up/complete?id=' + visit.id, 'POST')).status, 200);
    assert.equal((await request('follow-up/complete?id=' + crypto.randomUUID(), 'POST')).status, 404);
    const done = (await (await request('visits')).json()).find((v) => v.id === visit.id).followUp;
    assert.ok(done.completedAt >= done.assignedAt && done.completedAt <= new Date().toISOString());
    assert.equal(entries.find((v) => v.id === visit.id).reviewed, true);
    assert.equal((await (await request('visits', 'GET', undefined, other)).json()).length, seeded);
  } finally {
    await stop();
    await rm(data, { recursive: true, force: true });
  }
});
