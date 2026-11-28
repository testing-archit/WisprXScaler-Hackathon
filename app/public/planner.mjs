import { highestSeverity, severityRank } from './rules.config.mjs';
import { latestByPerson, offsetDate, dateKey } from './register.mjs';
import { normalize } from './i18n/numbers.mjs';
import { languagePack } from './i18n/catalog.mjs';
export function priorityList(visits, period, now = new Date()) {
  const limit = offsetDate(period === 'tomorrow' ? 1 : 0, now);
  return latestByPerson(visits)
    .filter((v) => (v.next && v.next <= limit) || (highestSeverity(v) === 'urgent' && !v.reviewed))
    .sort(
      (a, b) =>
        Number(highestSeverity(b) === 'urgent' && !b.reviewed) -
          Number(highestSeverity(a) === 'urgent' && !a.reviewed) ||
        (a.next || limit).localeCompare(b.next || limit) ||
        (severityRank[highestSeverity(a)] ?? 3) - (severityRank[highestSeverity(b)] ?? 3),
    );
}
export function weeklyCount(visits, now = new Date()) {
  const start = offsetDate(-((now.getDay() + 6) % 7), now),
    end = dateKey(now);
  return new Set(
    visits
      .filter((v) => {
        const day = dateKey(new Date(v.at));
        return day >= start && day <= end && !!highestSeverity(v);
      })
      .map((v) => v.person),
  ).size;
}
export function plannerIntent(words, code, names = []) {
  const text = normalize(words),
    pack = languagePack(code);
  if (
    text === normalize(pack.ui.weekQuery) ||
    /is hafte.*high risk|इस (?:हफ्ते|हफ़्ते).*जोखिम|high risk.*this week/u.test(text)
  )
    return 'week';
  if (
    text === normalize(pack.ui.tomorrowQuery) ||
    /kal kiske|कल किसके|tomorrow.?s visits/u.test(text)
  )
    return 'tomorrow';
  if (text === normalize(pack.ui.todayQuery) || /aaj kiske|आज किसके|today.?s visits/u.test(text))
    return 'today';
  if (
    names.some((n) =>
      [n.name, n.hi, n.name.split(' ')[0], n.hi.split(' ')[0]].some(
        (name) => text === normalize(pack.ui.lastQuery.replace('{name}', name)),
      ),
    ) ||
    /last visit|पिछली विज़िट|pichhli visit|pichli visit/u.test(text)
  )
    return 'last';
}
