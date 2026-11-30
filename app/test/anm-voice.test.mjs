import test from 'node:test';
import assert from 'node:assert/strict';
import { anmIntent, queue, ackTarget, queueText } from '../public/anm-voice.mjs';

test('ANM questions and acknowledgements in Hindi, Hinglish and English', () => {
  for (const [words, kind] of [
    ['Kaun urgent hai?', 'urgent'],
    ['कौन urgent है', 'urgent'],
    ['Who is urgent', 'urgent'],
    ['Aaj kitne high risk hain', 'count'],
    ['How many high risk', 'count'],
    ['Anita dekh liya', 'ack'],
    ['अनीता देख लिया', 'ack'],
    ['Mark reviewed Rekha', 'ack'],
    ['Rekha Devi, saatvan mahina', null],
  ])
    assert.equal(anmIntent(words), kind, words);
});

const now = new Date('2026-11-30T06:00:00Z');
const visit = (id, person, extra) => ({ id, person, at: '2026-11-30T04:00:00Z', symptoms: [], ...extra });

test('queue lists urgent first and an acknowledgement finds one open case', () => {
  const visits = [
    visit('bp', 'home-2', { systolic: 148, diastolic: 94 }),
    visit('hb', 'home-1', { hb: 6.5 }),
    visit('old', 'home-1', { systolic: 150, diastolic: 95, at: '2026-11-20T04:00:00Z', reviewed: true }),
    visit('fine', 'home-3', { systolic: 110, diastolic: 70 }),
  ];
  const q = queue(visits, now);
  assert.deepEqual(q.urgent.map((v) => v.id), ['hb']);
  assert.deepEqual(q.open.map((v) => v.id), ['hb', 'bp']);
  assert.deepEqual(q.flaggedToday.map((v) => v.id), ['bp', 'hb']);
  assert.equal(
    queueText('count', q, { lang: 'en', describe: (v) => v.id }),
    '1 urgent and 2 awaiting review in all. 2 flagged today.',
  );
  assert.equal(queueText('urgent', q, { lang: 'en', describe: (v) => v.id }), '1 urgent, awaiting review: hb.');
  assert.equal(
    queueText('urgent', queue([], now), { lang: 'hi', describe: String }),
    'कोई तत्काल केस जाँच के लिए बाकी नहीं है।',
  );
  assert.equal(ackTarget('Rekha dekh liya', visits).visit.id, 'hb');
  assert.equal(ackTarget('Anita dekh liya', visits).visit.id, 'bp');
  assert.equal(ackTarget('dekh liya', visits).reason, 'noName');
  assert.equal(ackTarget('Pooja dekh liya', visits).reason, 'nothingOpen');
  assert.equal(
    ackTarget('Sunita Devi dekh liya', [
      visit('e', 'home-16', { hb: 6 }),
      visit('w', 'home-17', { hb: 6 }),
    ]).reason,
    'ambiguous',
  );
});

import { summaryParts, summaryText } from '../public/anm-voice.mjs';

test('the ANM daily summary is asked for in Hindi, Hinglish and English', () => {
  for (const words of ['Aaj ki report', 'aaj ki report sunao', 'आज की रिपोर्ट', 'Daily summary', "Today's summary"])
    assert.equal(anmIntent(words), 'summary', words);
  assert.equal(anmIntent('Anita dekh liya'), 'ack');
});

test('the ANM daily summary covers review, follow-ups and low stock', () => {
  const visits = [
    visit('hb', 'home-1', { hb: 6.5 }),
    visit('bp', 'home-2', { systolic: 148, diastolic: 94 }),
    visit('late', 'home-3', { followUp: { action: 'Recheck BP', due: '2026-11-28' } }),
    visit('due', 'home-4', { followUp: { action: 'Recheck Hb', due: '2026-11-30' } }),
    visit('done', 'home-5', { followUp: { action: 'Visit', due: '2026-11-20', completedAt: '2026-11-21T04:00:00Z' } }),
  ];
  const stock = [{ worker: 'Meena', item: 'ifa', kind: 'received', qty: 5, at: '2026-11-01T04:00:00Z' }];
  const parts = summaryParts(visits, stock, ['Meena', 'Sita'], now);
  assert.deepEqual(parts.urgent.map((v) => v.id), ['hb']);
  assert.equal(parts.open.length, 2);
  assert.deepEqual(parts.overdue.map((v) => v.id), ['late']);
  assert.deepEqual(parts.dueToday.map((v) => v.id), ['due']);
  assert.equal(parts.lowStock.length, 1);
  assert.equal(parts.lowStock[0].worker, 'Meena');
  const text = summaryText(parts, { lang: 'en', nameOf: (v) => v.person, itemName: (i) => i.toUpperCase() });
  assert.match(text, /1 urgent, awaiting your review: home-1\./);
  assert.match(text, /1 more flagged visits/);
  assert.match(text, /1 follow-ups overdue: home-3\./);
  assert.match(text, /1 follow-ups due today\./);
  assert.match(text, /Low stock: Meena, IFA/);
  const hindi = summaryText(parts, { lang: 'hi', nameOf: (v) => v.person, itemName: (i) => i });
  assert.match(hindi, /आपकी आशाओं की आज की रिपोर्ट/);
});

test('an empty day says nothing is waiting', () => {
  const text = summaryText(summaryParts([], [], ['Meena'], now), { lang: 'en', nameOf: String, itemName: String });
  assert.equal(text, 'Today’s summary for your ASHAs. Nothing is waiting for you today.');
});
