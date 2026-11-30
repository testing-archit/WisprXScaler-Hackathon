import { normalize } from './i18n/numbers.mjs';
import { findPeople } from './extract.mjs';
import { findFlags, highestSeverity, severityRank } from './rules.config.mjs';
import { careText } from './i18n/care.mjs';
import { planDate } from './screening.mjs';
import { openTasks } from './tasks.mjs';
import { stockStatus } from './stock.mjs';
import { cbacScore, latestCbac } from './cbac.mjs';

// What an ANM can ask of her review queue by voice, in Hindi, Hinglish and English.
const asks = {
  summary: [
    'aaj ki report',
    'aaj ka summary',
    'aaj ka saar',
    'din ki report',
    'daily summary',
    'todays summary',
    'today summary',
    'summary sunao',
    'report sunao',
    'आज की रिपोर्ट',
    'आज का सारांश',
    'रिपोर्ट सुनाओ',
  ],
  ack: [
    'dekh liya',
    'dekh li',
    'review ho gaya',
    'review kar liya',
    'देख लिया',
    'देख ली',
    'रिव्यू हो गया',
    'mark reviewed',
    'reviewed',
    'acknowledged',
    'seen',
  ],
  urgent: [
    'kaun urgent hai',
    'kaun kaun urgent hai',
    'urgent kaun hai',
    'urgent cases',
    'urgent case',
    'कौन urgent है',
    'कौन अर्जेंट है',
    'कौन तत्काल है',
    'who is urgent',
    'urgent list',
  ],
  count: [
    'kitne high risk',
    'kitne high risk hain',
    'aaj kitne high risk',
    'kitne case',
    'कितने high risk',
    'कितने हाई रिस्क',
    'कितने केस',
    'how many high risk',
    'how many cases',
    'queue summary',
  ],
};
const has = (text, list) =>
  list.some((p) => (' ' + text + ' ').includes(' ' + normalize(p) + ' '));

export function anmIntent(words) {
  const text = normalize(words).replace(/[’']/g, '');
  // A name with "dekh liya" is an acknowledgement; check it before the questions.
  if (has(text, asks.ack)) return 'ack';
  if (has(text, asks.summary.map((p) => p.replace(/[’']/g, '')))) return 'summary';
  if (has(text, asks.urgent)) return 'urgent';
  if (has(text, asks.count)) return 'count';
  return null;
}

const flagged = (visits) => visits.filter((v) => findFlags(v).length);
const byPriority = (a, b) =>
  severityRank[highestSeverity(a)] - severityRank[highestSeverity(b)] || a.at.localeCompare(b.at);

export function queue(visits, now = new Date()) {
  const open = flagged(visits).filter((v) => !v.reviewed).sort(byPriority);
  const today = planDate(0, now);
  const day = (iso) => planDate(0, new Date(iso));
  return {
    urgent: open.filter((v) => highestSeverity(v) === 'urgent'),
    open,
    flaggedToday: flagged(visits).filter((v) => day(v.at) === today),
  };
}

// The visit a spoken acknowledgement refers to: the named woman's most pressing
// unreviewed flag. No name, or a name with nothing open, needs a question.
export function ackTarget(words, visits) {
  const people = new Set(findPeople(words).map((p) => p.id));
  if (!people.size) return { reason: 'noName' };
  const open = flagged(visits)
    .filter((v) => !v.reviewed && people.has(v.person))
    .sort(byPriority);
  if (!open.length) return { reason: 'nothingOpen' };
  const women = new Set(open.map((v) => v.person));
  if (women.size > 1) return { reason: 'ambiguous', choices: open };
  return { visit: open[0] };
}

const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, k) => values[k] ?? '');

export function queueText(kind, q, { lang, describe }) {
  const say = (key, values = {}) => fill(careText(lang, key), values);
  if (kind === 'count')
    return say('anmCount', {
      urgent: q.urgent.length,
      open: q.open.length,
      today: q.flaggedToday.length,
    });
  if (!q.urgent.length) return say('anmNoUrgent');
  return say('anmUrgent', { n: q.urgent.length }) + ' ' + q.urgent.map(describe).join('. ') + '.';
}

// The ANM's day across her ASHAs: cases awaiting review (urgent first),
// what was flagged today, follow-ups that are overdue or due today, and
// which ASHAs are running low on supplies.
export function summaryParts(visits, stock, workers, now = new Date(), cbac = []) {
  const q = queue(visits, now);
  const today = planDate(0, now);
  const tasks = openTasks(visits);
  const lowStock = workers
    .map((worker) => ({ worker, items: stockStatus(stock, worker, now).filter((r) => r.low && stock.some((e) => e.worker === worker && e.item === r.item)).map((r) => r.item) }))
    .filter((w) => w.items.length);
  return {
    urgent: q.urgent,
    open: q.open,
    flaggedToday: q.flaggedToday,
    overdue: tasks.filter((v) => v.followUp.due < today),
    dueToday: tasks.filter((v) => v.followUp.due === today),
    lowStock,
    ncd: [...new Set(cbac.map((e) => e.person))]
      .map((p) => latestCbac(cbac, p))
      .filter((e) => {
        const r = cbacScore(e);
        return r.refer || r.atRisk;
      }),
  };
}

export function summaryText(parts, { lang, nameOf, itemName }) {
  const say = (key, values = {}) => fill(careText(lang, key), values);
  const names = (list) => [...new Set(list.map(nameOf))].join(', ');
  const lines = [say('anmSumHello')];
  if (parts.urgent.length) lines.push(say('anmSumUrgent', { n: parts.urgent.length, list: names(parts.urgent) }));
  const routine = parts.open.length - parts.urgent.length;
  if (routine > 0) lines.push(say('anmSumOpen', { n: routine }));
  if (parts.flaggedToday.length) lines.push(say('anmSumToday', { n: parts.flaggedToday.length }));
  if (parts.overdue.length) lines.push(say('anmSumOverdue', { n: parts.overdue.length, list: names(parts.overdue) }));
  if (parts.dueToday.length) lines.push(say('anmSumDue', { n: parts.dueToday.length }));
  if (parts.ncd?.length) lines.push(say('anmSumNcd', { n: parts.ncd.length, list: names(parts.ncd) }));
  if (parts.lowStock.length)
    lines.push(
      say('anmSumStock', {
        list: parts.lowStock.map((w) => w.worker + ', ' + w.items.map(itemName).join(' ' + say('anmSumAnd') + ' ')).join('; '),
      }),
    );
  if (lines.length === 1) lines.push(say('anmSumClear'));
  return lines.join(' ');
}
