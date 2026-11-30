import test from 'node:test';
import assert from 'node:assert/strict';
import { parseStock, stockStatus, seedStock, validStockEvent } from '../public/stock.mjs';
import { workers, households } from '../public/register.mjs';

test('spoken stock sentences in Hindi, Hinglish and English', () => {
  assert.deepEqual(parseStock('Rekha ko 30 iron ki goli di'), { kind: 'given', item: 'ifa', qty: 30, person: 'home-1' });
  assert.deepEqual(parseStock('रेखा को तीस आयरन की गोली दी'), { kind: 'given', item: 'ifa', qty: 30, person: 'home-1' });
  assert.deepEqual(parseStock('stock mein pachas calcium ki goli aayi'), { kind: 'received', item: 'calcium', qty: 50, person: null });
  assert.deepEqual(parseStock('Received 20 ORS packets', 'en'), { kind: 'received', item: 'ors', qty: 20, person: null });
  assert.deepEqual(parseStock('Anita ko do nischay kit diye'), { kind: 'given', item: 'pregKit', qty: 2, person: 'home-2' });
  assert.deepEqual(parseStock('kitna stock hai'), { kind: 'query' });
  assert.deepEqual(parseStock('stock mein pachas calcium ki goli aayi', 'en'), { kind: 'received', item: 'calcium', qty: 50, person: null });
  assert.equal(parseStock('Rekha Devi, BP 140 by 90'), null);
  assert.deepEqual(parseStock('iron ki goli di'), { kind: 'given', item: 'ifa', qty: null });
});

test('balance, pace and days left, with low stock flagged', () => {
  const now = new Date('2026-11-30T10:00:00Z');
  const events = seedStock(workers, households, now);
  const sunita = Object.fromEntries(stockStatus(events, workers[0], now).map((s) => [s.item, s]));
  assert.equal(sunita.ifa.balance, 200);
  assert.equal(sunita.ifa.perDay, 10);
  assert.equal(sunita.ifa.daysLeft, 20);
  assert.equal(sunita.ifa.low, false);
  const meena = Object.fromEntries(stockStatus(events, workers[1], now).map((s) => [s.item, s]));
  assert.equal(meena.ifa.balance, 40);
  assert.equal(meena.ifa.low, true);
  assert.equal(meena.calcium.low, true); // 12 days left at the current pace
  assert.equal(meena.pregKit.daysLeft, null); // none handed out this month
  assert.ok(events.every((e) => validStockEvent(e, workers, households)));
  assert.equal(new Set(events.map((e) => e.id)).size, events.length);
});

test('stock events are checked before they are stored', () => {
  const ok = { id: 'abcd-1234', worker: workers[0], item: 'ifa', kind: 'given', qty: 30, at: new Date().toISOString(), confirmed: true, person: 'home-1' };
  assert.equal(validStockEvent(ok, workers, households), true);
  for (const bad of [{ confirmed: false }, { qty: 0 }, { qty: 2.5 }, { qty: 5000 }, { item: 'paracetamol' }, { kind: 'lost' }, { person: 'nobody' }, { worker: 'X' }, { at: 'soon' }])
    assert.equal(validStockEvent({ ...ok, ...bad }, workers, households), false, JSON.stringify(bad));
});
