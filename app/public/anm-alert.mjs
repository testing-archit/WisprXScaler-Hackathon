import { normalize } from './i18n/numbers.mjs';
import { careText } from './i18n/care.mjs';
import { findFlags, ruleLabel, highestSeverity } from './rules.config.mjs';

// A ready-to-send message for the ANM about one confirmed, flagged visit. The
// ASHA sends it herself through WhatsApp or SMS; nothing leaves the phone
// until she presses send there.
const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, k) => values[k] ?? '');

export function alertText(visit, { lang, name, village, worker, time }) {
  const say = (key, values) => fill(careText(lang, key), values);
  const findings = [
    visit.systolic != null && visit.diastolic != null
      ? 'BP ' + visit.systolic + '/' + visit.diastolic
      : '',
    visit.hb != null ? 'Hb ' + visit.hb : '',
    visit.month != null ? say('alertMonth', { n: visit.month }) : '',
  ].filter(Boolean);
  const reasons = findFlags(visit).map((r) => ruleLabel(r.id, lang) || ruleLabel(r.id, 'en'));
  return [
    say('alertHead', {}),
    name + ', ' + village + '.',
    findings.length ? findings.join(', ') + '.' : '',
    reasons.length ? reasons.join(', ') + '.' : '',
    say(highestSeverity(visit) === 'urgent' ? 'alertUrgent' : 'alertReview', {}),
    say('alertFrom', { worker, time }),
  ]
    .filter(Boolean)
    .join('\n');
}

// Indian mobile numbers are stored as typed. WhatsApp needs the country code.
export function phoneDigits(raw = '') {
  const digits = String(raw).replace(/[^\d]/g, '');
  if (/^[6-9]\d{9}$/.test(digits)) return '91' + digits;
  if (/^0[6-9]\d{9}$/.test(digits)) return '91' + digits.slice(1);
  return /^\d{8,15}$/.test(digits) ? digits : '';
}

export function alertLinks(text, raw) {
  const digits = phoneDigits(raw);
  const body = encodeURIComponent(text);
  return {
    // Without a number, WhatsApp opens its contact picker with the text ready.
    whatsapp: 'https://wa.me/' + digits + '?text=' + body,
    sms: 'sms:' + (digits ? '+' + digits : '') + '?body=' + body,
  };
}

const phrases = [
  'anm ko bhejo',
  'anm ko batao',
  'anm ko message',
  'didi ko bhejo',
  'didi ko batao',
  'एएनएम को भेजो',
  'एएनएम को बताओ',
  'दीदी को भेजो',
  'दीदी को बताओ',
  'send to anm',
  'message the anm',
  'tell the anm',
  'alert anm',
  'alert the anm',
];
export function alertIntent(words) {
  const text = ' ' + normalize(words) + ' ';
  return phrases.some((p) => text.includes(' ' + normalize(p) + ' '));
}
