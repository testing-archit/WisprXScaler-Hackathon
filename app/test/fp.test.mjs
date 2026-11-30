import test from 'node:test';
import assert from 'node:assert/strict';
import { nextDue, fpStatus, parseFp, seedFp, validFpEvent } from '../public/fp.mjs';
import { households, workers } from '../public/register.mjs';

const now = new Date('2026-11-30T10:00:00Z');

test('follow-ups, repeat doses and resupply fall due on the method schedule', () => {
  assert.equal(nextDue('ppiucd', '2026-11-20T10:00:00Z', now), '2027-01-01'); // 6 weeks
  assert.equal(nextDue('antara', '2026-09-01T10:00:00Z', now), '2026-11-30'); // 3 months
  assert.equal(nextDue('malaN', '2026-11-01T10:00:00Z', now), '2026-11-29'); // 28 days
  assert.equal(nextDue('femaleSterilisation', '2026-11-25T10:00:00Z', now), '2026-12-02'); // 7-day check
  assert.equal(nextDue('lam', '2026-11-01T10:00:00Z', now, '2026-11-01'), '2027-04-30'); // 6 months
  assert.equal(nextDue('none', '2026-11-01T10:00:00Z', now), null);
});

test('status says what each woman needs', () => {
  const h = { id: 'home-1', birthDate: '2026-11-01', lmp: '2026-01-25' };
  const ev = (method, at, kind = 'adopted') => ({ person: 'home-1', method, kind, at });
  assert.equal(fpStatus([], h, now).need, 'counselPostpartum');
  assert.equal(fpStatus([ev('condom', '2026-10-25T10:00:00Z')], h, now).need, 'overdue');
  assert.equal(fpStatus([ev('malaN', '2026-11-05T10:00:00Z')], h, now).need, 'dueSoon');
  assert.equal(fpStatus([ev('ppiucd', '2026-11-01T10:00:00Z')], h, now).need, null);
  const late = { id: 'home-1', lmp: '2026-05-01' }; // 30 weeks
  assert.equal(fpStatus([], late, now).need, 'counselPlan');
  assert.equal(fpStatus([ev('ppiucd', '2026-11-20T10:00:00Z', 'planned')], late, now).need, null);
});

test('spoken family planning entries, past and planned', () => {
  assert.deepEqual(parseFp('Rekha ne copper-T lagwaya'), { method: 'ppiucd', person: 'home-1', kind: 'adopted' });
  assert.deepEqual(parseFp('Anita antara injection lagwayegi'), { method: 'antara', person: 'home-2', kind: 'planned' });
  assert.deepEqual(parseFp('Anita ko antara injection lagi'), { method: 'antara', person: 'home-2', kind: 'adopted' });
  assert.deepEqual(parseFp('रेखा ने नसबंदी करवाई'), { method: 'femaleSterilisation', person: 'home-1', kind: 'adopted' });
  assert.deepEqual(parseFp('Rekha koi tarika nahi'), { method: 'none', person: 'home-1', kind: 'adopted' });
  assert.equal(parseFp('Rekha Devi, BP 140 by 90'), null);
});

test('seeded records cover each need and pass validation', () => {
  const rows = seedFp(households, now);
  assert.ok(rows.length >= 5);
  assert.ok(rows.every((r) => validFpEvent(r, workers, households)));
  const needs = households
    .filter((h) => !h.legacy)
    .map((h) => fpStatus(rows, h, now).need)
    .filter(Boolean);
  for (const need of ['counselPostpartum', 'overdue', 'counselPlan']) assert.ok(needs.includes(need), need);
  for (const r of rows.filter((r) => r.kind === 'adopted')) {
    const h = households.find((x) => x.id === r.person);
    assert.ok(r.at.slice(0, 10) >= h.birthDate, r.id);
  }
});
