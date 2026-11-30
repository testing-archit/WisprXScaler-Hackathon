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
