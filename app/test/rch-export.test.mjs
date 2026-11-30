import test from 'node:test';
import assert from 'node:assert/strict';
import { rchHeaders, rchRows, rchDate } from '../public/rch-export.mjs';

test('RCH export numbers ANC visits per woman and uses DD-MM-YYYY', () => {
  const people = {
    a: { name: 'Rekha Devi', village: 'Rampur', lmp: '2026-05-01', edd: '2027-02-05', partner: 'Ramesh' },
    b: { name: 'Anita Kumari', village: 'Rampur' },
  };
  const visits = [
    { id: '2', person: 'a', at: '2026-11-20T05:00:00Z', systolic: 142, diastolic: 92, symptoms: ['swelling'], iron: false },
    { id: '1', person: 'a', at: '2026-10-20T05:00:00Z', systolic: 118, diastolic: 76, symptoms: [], iron: true },
    { id: '3', person: 'b', at: '2026-11-29T20:00:00Z', type: 'anc', hb: 6.8, symptoms: [] },
    { id: '4', person: 'b', at: '2026-11-29T05:00:00Z', type: 'pnc', symptoms: [] },
    { id: '5', person: 'b', at: '2026-11-29T05:00:00Z', pending: true, symptoms: [] },
  ];
  const rows = rchRows(visits, (id) => people[id], () => 'Sunita Kumari');
  const col = (row, name) => row[rchHeaders.indexOf(name)];
  assert.equal(rows.length, 3);
  assert.ok(rows.every((r) => r.length === rchHeaders.length));
  assert.deepEqual(rows.map((r) => col(r, 'ANC number')), [1, 2, 1]);
  assert.equal(col(rows[0], 'LMP date'), '01-05-2026');
  assert.equal(col(rows[0], 'Pregnancy weeks'), 24);
  assert.equal(col(rows[0], 'High risk (Y/N)'), 'N');
  assert.equal(col(rows[1], 'High risk (Y/N)'), 'Y');
  assert.equal(col(rows[1], 'Husband name'), 'Ramesh');
  // 20:00 UTC on 29 Nov is 30 Nov in India.
  assert.equal(col(rows[2], 'ANC date'), '30-11-2026');
  assert.equal(col(rows[2], 'Pregnancy weeks'), '');
  assert.match(col(rows[2], 'High risk reasons'), /7/);
  assert.equal(rchDate(''), '');
  assert.equal(rchDate('2026-12-01'), '01-12-2026');
});
