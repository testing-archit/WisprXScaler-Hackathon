import test from 'node:test';
import assert from 'node:assert/strict';
import { hbncSchedule, babyAgeDays, newbornFindings } from '../public/hbnc.mjs';
import { trendFindings } from '../public/trends.mjs';
import { seedHistory, practiceDetails } from '../public/seed-history.mjs';
import { seedVisits } from '../public/register.mjs';
import { practiceHouseholds } from '../public/demo-data.mjs';

const birthDate = '2026-11-01';
const day = (n) => new Date(Date.parse(birthDate) + n * 86400000 + 5 * 3600000);
const pnc = (n, babyWeight) => ({ id: 'd' + n, at: day(n).toISOString(), type: 'pnc', extra: { babyWeight }, symptoms: [] });

test('HBNC visits on days 3, 7, 14, 21, 28 and 42', () => {
  assert.equal(babyAgeDays(birthDate, day(9)), 9);
  const s = hbncSchedule(birthDate, [pnc(2, 3), pnc(10, 3.1)], day(16));
  assert.deepEqual(s.map((c) => c.status), ['done', 'missed', 'done', 'due', 'upcoming', 'upcoming']);
  assert.deepEqual([s[0].atDay, s[2].atDay, s[1].date], [2, 10, '2026-11-08']);
});

test('newborn weight loss, slow regain and missed visits are found', () => {
  const ids = (visits, now, bw = 3) =>
    newbornFindings(visits, { birthDate, birthWeight: bw }, now).map((f) => f.id + ':' + f.severity);
  assert.deepEqual(ids([pnc(3, 2.85), pnc(7, 2.95)], day(7)), []);
  assert.deepEqual(ids([pnc(3, 2.85), pnc(6, 2.6)], day(7)), ['newbornLoss:review']);
  assert.deepEqual(ids([pnc(3, 2.85), pnc(7, 2.9), pnc(14, 2.95)], day(14)), ['newbornNotRegained:review']);
  assert.deepEqual(ids([pnc(3, 2.9)], day(9)), ['hbncMissed:review', 'hbncDue:watch']);
  assert.deepEqual(newbornFindings([pnc(3, 2.9)], {}, day(9)), []);
});

test('delivered practice women carry newborn patterns into the trend engine', () => {
  const now = new Date();
  const all = [...seedHistory(now), ...seedVisits(now)];
  const found = (i) => {
    const p = practiceHouseholds[i];
    return trendFindings(all.filter((v) => v.person === p.id), practiceDetails(i, now), now).map((f) => f.id);
  };
  assert.ok(found(11).includes('newbornLoss'));
  assert.ok(found(23).includes('newbornNotRegained'));
  assert.ok(found(29).includes('hbncMissed'));
  assert.ok(!found(17).some((id) => id.startsWith('newborn') || id === 'hbncMissed'));
  for (const i of [5, 11, 17, 23, 29]) {
    const d = practiceDetails(i, now);
    assert.ok(d.lmp < d.birthDate && d.delivered);
  }
});
