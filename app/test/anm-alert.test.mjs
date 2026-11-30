import test from 'node:test';
import assert from 'node:assert/strict';
import { alertText, alertLinks, phoneDigits, alertIntent } from '../public/anm-alert.mjs';

const visit = { id: 'v', systolic: 140, diastolic: 90, month: 7, symptoms: ['swelling'], iron: false };
const who = { name: 'Rekha Devi', village: 'Rampur', worker: 'Sunita Kumari', time: '30 Nov · 9:30 am' };

test('alert message states who, what was found, why and what to do', () => {
  const en = alertText(visit, { lang: 'en', ...who });
  assert.equal(en.split('\n')[0], 'ASHA Saathi alert');
  assert.equal(en.split('\n')[1], 'Rekha Devi, Rampur.');
  assert.equal(en.split('\n')[2], 'BP 140/90, month 7.');
  assert.match(en, /Urgent: please contact her today\./);
  assert.match(en, /ASHA Sunita Kumari, 30 Nov · 9:30 am\.$/);
  const hi = alertText({ ...visit, symptoms: [] }, { lang: 'hi', ...who });
  assert.match(hi, /^आशा साथी सूचना\n/);
  assert.match(hi, /7वाँ महीना/);
  assert.match(hi, /कृपया जाँच करें।/);
});

test('phone numbers and links for WhatsApp and SMS', () => {
  assert.equal(phoneDigits('98765 43210'), '919876543210');
  assert.equal(phoneDigits('09876543210'), '919876543210');
  assert.equal(phoneDigits('+91 98765-43210'), '919876543210');
  assert.equal(phoneDigits('12'), '');
  const links = alertLinks('BP 140/90 & swelling', '9876543210');
  assert.equal(links.whatsapp, 'https://wa.me/919876543210?text=BP%20140%2F90%20%26%20swelling');
  assert.equal(links.sms, 'sms:+919876543210?body=BP%20140%2F90%20%26%20swelling');
  assert.equal(alertLinks('x', '').whatsapp, 'https://wa.me/?text=x');
});

test('send-to-ANM phrases', () => {
  for (const words of ['Rekha ka ANM ko bhejo', 'एएनएम को भेजो', 'didi ko batao', 'Send to ANM'])
    assert.equal(alertIntent(words), true, words);
  assert.equal(alertIntent('ANM ko phone karo'), false);
});
