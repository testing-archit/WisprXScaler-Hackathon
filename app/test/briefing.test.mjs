import test from 'node:test';
import assert from 'node:assert/strict';
import { briefingParts, briefingText, briefingIntent, briefingKey } from '../public/briefing.mjs';

// 30 Nov 2026, 08:00 IST
const now = new Date('2026-11-30T02:30:00Z');
const at = '2026-11-29T05:00:00Z';
const task = (due, action = 'Recheck BP') => ({ action, due, completedAt: null });

test('briefing orders urgent, overdue, today and visits, naming each woman once', () => {
  const visits = [
    { id: 'u', person: 'p1', at, systolic: 165, diastolic: 112, symptoms: [], followUp: task('2026-11-28') },
    { id: 'o', person: 'p2', at, symptoms: [], followUp: task('2026-11-28', 'Ask about iron') },
    { id: 't', person: 'p3', at, symptoms: [], followUp: task('2026-11-30', 'Check swelling') },
    { id: 'h', person: 'p4', at, symptoms: [], next: '2026-11-30' },
    { id: 'later', person: 'p5', at, symptoms: [], next: '2026-12-04', followUp: task('2026-12-02') },
  ];
  const parts = briefingParts(visits, now);
  assert.deepEqual(
    Object.fromEntries(Object.entries(parts).map(([k, l]) => [k, l.map((v) => v.id)])),
    { urgent: ['u'], overdue: ['o'], tasks: ['t'], newborns: [], homes: ['h'] },
  );
  const text = briefingText(parts, { name: 'Sunita', lang: 'hi', nameOf: (v) => v.person });
  assert.equal(
    text,
    'नमस्ते Sunita। आज का प्लान। 1 तत्काल, पहले संपर्क करें: p1। 1 फ़ॉलो-अप में देर: p2, Ask about iron। आज के 1 फ़ॉलो-अप: p3, Check swelling। 1 घरों में जाना है: p4।',
  );
  const empty = briefingText(briefingParts([], now), { name: 'Sunita', lang: 'en', nameOf: String });
  assert.equal(empty, 'Namaste Sunita. Here is today. Nothing is due today.');
});

test('briefing is asked for in Hindi, Hinglish and English, once a Kolkata day', () => {
  for (const words of ['Aaj ka plan batao', 'आज का प्लान बताओ', "Today's briefing", 'subah ki report'])
    assert.equal(briefingIntent(words), true, words);
  assert.equal(briefingIntent('aaj kiske ghar jaana hai'), false);
  assert.equal(briefingKey('Sunita Kumari', now), 'saathi-briefed/Sunita Kumari/2026-11-30');
  assert.equal(
    briefingKey('Sunita Kumari', new Date('2026-11-30T19:00:00Z')),
    'saathi-briefed/Sunita Kumari/2026-12-01',
  );
});
