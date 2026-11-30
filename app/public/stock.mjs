import { normalize, spokenNumber } from './i18n/numbers.mjs';
import { findPeople } from './extract.mjs';

// The supplies an ASHA hands out, and how she says them.
export const stockItems = {
  ifa: { unit: 'tablets', min: 60, aliases: ['iron', 'ifa', 'iron ki goli', 'lal goli', 'आयरन', 'आयरन की गोली', 'लाल गोली', 'आइरन'] },
  calcium: { unit: 'tablets', min: 60, aliases: ['calcium', 'calcium ki goli', 'safed goli', 'कैल्शियम', 'कैल्सियम', 'सफ़ेद गोली'] },
  folic: { unit: 'tablets', min: 30, aliases: ['folic', 'folic acid', 'फोलिक', 'फ़ोलिक', 'फोलिक एसिड'] },
  ors: { unit: 'packets', min: 10, aliases: ['ors', 'o r s', 'ओआरएस', 'घोल', 'ghol'] },
  pregKit: { unit: 'kits', min: 3, aliases: ['pregnancy kit', 'nischay', 'nishchay', 'test kit', 'निश्चय', 'प्रेगनेंसी किट', 'जाँच किट'] },
};
const receivedWords = ['aayi', 'aaye', 'aaya', 'aai', 'mili', 'mile', 'mila', 'received', 'got', 'aa gayi', 'आई', 'आए', 'आया', 'मिली', 'मिले', 'मिला'];
const givenWords = ['di', 'diya', 'diye', 'de di', 'de diya', 'baanti', 'gave', 'given', 'दी', 'दिया', 'दिए', 'दे दी', 'बाँटी'];
const queryWords = ['kitna stock', 'stock batao', 'kitni bachi', 'kitni goli bachi', 'stock kitna', 'कितना स्टॉक', 'स्टॉक बताओ', 'कितनी बची', 'how much stock', 'stock left'];

const has = (text, words) => words.some((w) => (' ' + text + ' ').includes(' ' + normalize(w) + ' '));

// What a spoken stock sentence means: received, given (to whom) or a question.
export function parseStock(words, code = 'hi') {
  const text = normalize(words);
  if (has(text, queryWords)) return { kind: 'query' };
  const item = Object.keys(stockItems).find((k) => has(text, stockItems[k].aliases));
  const kind = has(text, receivedWords) ? 'received' : has(text, givenWords) ? 'given' : null;
  if (!item || !kind) return null;
  // The quantity is the first run of number words that parses as a whole number.
  const tokens = text.split(' ');
  let qty = null;
  for (let i = 0; i < tokens.length && qty == null; i++)
    for (let j = Math.min(tokens.length, i + 4); j > i; j--) {
      const phrase = tokens.slice(i, j).join(' ');
      // Hindi number words count whatever language is set.
      const n = spokenNumber(phrase, code) ?? spokenNumber(phrase, 'hi') ?? spokenNumber(phrase, 'en');
      if (Number.isInteger(n) && n > 0) {
        qty = n;
        break;
      }
    }
  if (qty == null || qty > 1000) return { kind, item, qty: null };
  const people = kind === 'given' ? findPeople(words) : [];
  return { kind, item, qty, person: people.length === 1 ? people[0].id : null };
}

// Balance and pace for one ASHA: what is left, how fast it goes, when it runs out.
export function stockStatus(events, worker, now = new Date()) {
  const monthAgo = new Date(now.getTime() - 30 * 86400000).toISOString();
  return Object.entries(stockItems).map(([item, meta]) => {
    const mine = events.filter((e) => e.worker === worker && e.item === item);
    const received = mine.filter((e) => e.kind === 'received').reduce((n, e) => n + e.qty, 0);
    const given = mine.filter((e) => e.kind === 'given').reduce((n, e) => n + e.qty, 0);
    const recent = mine.filter((e) => e.kind === 'given' && e.at >= monthAgo).reduce((n, e) => n + e.qty, 0);
    const balance = received - given;
    const perDay = recent / 30;
    const daysLeft = perDay > 0 ? Math.floor(balance / perDay) : null;
    const lastGiven = mine.filter((e) => e.kind === 'given').sort((a, b) => b.at.localeCompare(a.at))[0] || null;
    return {
      item,
      unit: meta.unit,
      balance,
      perDay: Math.round(perDay * 10) / 10,
      daysLeft,
      low: balance <= meta.min || (daysLeft != null && daysLeft < 14),
      out: balance <= 0,
      lastGiven,
    };
  });
}

export function validStockEvent(e, workers, households) {
  return (
    e &&
    typeof e.id === 'string' &&
    /^[a-z0-9-]{8,64}$/i.test(e.id) &&
    e.confirmed === true &&
    workers.includes(e.worker) &&
    Object.hasOwn(stockItems, e.item) &&
    ['received', 'given'].includes(e.kind) &&
    Number.isInteger(e.qty) &&
    e.qty > 0 &&
    e.qty <= 1000 &&
    Number.isFinite(Date.parse(e.at)) &&
    (e.person == null || households.some((h) => h.id === e.person))
  );
}

// Thirty days of fictional stock for the practice register: each ASHA received
// a supply and handed it out on visits. Meena Devi is low on iron and calcium.
export function seedStock(workers, households, now = new Date()) {
  const events = [];
  const at = (daysAgo) => new Date(now.getTime() - daysAgo * 86400000).toISOString();
  workers.forEach((worker, w) => {
    const supply = { ifa: 500, calcium: 600, folic: 90, ors: 30, pregKit: 10 };
    if (w === 1) Object.assign(supply, { ifa: 340, calcium: 280 });
    for (const [item, qty] of Object.entries(supply))
      events.push({ id: 'seed-stock-' + w + '-' + item, worker, item, kind: 'received', qty, at: at(30), confirmed: true });
    const homes = households.filter((h) => h.worker === worker && !h.legacy).slice(0, 5);
    homes.forEach((h, k) => {
      for (const day of [26, 12]) {
        events.push({ id: 'seed-give-' + w + '-' + k + '-ifa-' + day, worker, item: 'ifa', kind: 'given', qty: 30, person: h.id, at: at(day - k), confirmed: true });
        events.push({ id: 'seed-give-' + w + '-' + k + '-cal-' + day, worker, item: 'calcium', kind: 'given', qty: w === 1 ? 20 : 30, person: h.id, at: at(day - k), confirmed: true });
      }
      if (k < 2) events.push({ id: 'seed-give-' + w + '-' + k + '-ors', worker, item: 'ors', kind: 'given', qty: 2, person: h.id, at: at(9 + k), confirmed: true });
    });
  });
  return events;
}
