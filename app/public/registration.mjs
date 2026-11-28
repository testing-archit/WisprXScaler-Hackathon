import { languagePack, variants } from './i18n/catalog.mjs';
import { spokenNumber, normalize } from './i18n/numbers.mjs';
export const registrationFields = {
  name: 'womanName',
  partner: 'partnerName',
  age: 'ageYears',
  village: 'village',
  phone: 'phone',
  lmp: 'lmp',
  previous: 'pregnancies',
  caesarean: 'previousCSection',
  stillbirth: 'previousStillbirth',
  miscarriage: 'miscarriage',
};
const iso = (d) => d.toISOString().slice(0, 10);
export function menstrualDate(input, code, base = new Date()) {
  const day = new Date(Date.UTC(base.getFullYear(), base.getMonth(), base.getDate()));
  if (/^\d{4}-\d\d-\d\d$/.test(input)) {
    const d = new Date(input + 'T00:00:00Z');
    return Number.isFinite(+d) && iso(d) === input && d <= day ? input : null;
  }
  const text = normalize(input);
  const pack = languagePack(code);
  const suffixes = [
    pack.ui.monthsAgo,
    'months ago',
    'mahine pehle',
    'महीने पहले',
    'माह पहले',
    'महीना पहले',
  ];
  for (const suffix of suffixes) {
    if (!text.endsWith(' ' + suffix)) continue;
    const months = spokenNumber(text.slice(0, -suffix.length).trim(), code);
    if (!Number.isInteger(months) || months < 0 || months > 10) return null;
    const result = new Date(day);
    result.setUTCDate(1);
    result.setUTCMonth(result.getUTCMonth() - months);
    const last = new Date(
      Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0),
    ).getUTCDate();
    result.setUTCDate(Math.min(day.getUTCDate(), last));
    return iso(result);
  }
  for (let month = 0; month < 12; month++)
    for (const locale of [pack.browserCode, 'en-IN']) {
      const name = normalize(
        new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' }).format(
          new Date(Date.UTC(2025, month, 1)),
        ),
      );
      const parts = text.split(name);
      if (parts.length !== 2) continue;
      const number = spokenNumber(parts[0].trim() || parts[1].trim(), code);
      if (!Number.isInteger(number) || number < 1 || number > 31) continue;
      const d = new Date(Date.UTC(day.getUTCFullYear(), month, number));
      if (d.getUTCMonth() !== month) return null;
      if (d > day) d.setUTCFullYear(d.getUTCFullYear() - 1);
      return iso(d);
    }
  return null;
}
export function gestation(lmp, base = new Date()) {
  const start = Date.parse(lmp + 'T00:00:00Z');
  if (!Number.isFinite(start)) return {};
  const today = Date.UTC(base.getFullYear(), base.getMonth(), base.getDate());
  return {
    edd: iso(new Date(start + 280 * 86400000)),
    month: Math.max(1, Math.ceil(((today - start) / 86400000 + 1) / 30.44)),
  };
}
export function validRegistration(row) {
  if (
    !row ||
    !['name', 'village', 'worker'].every(
      (k) => typeof row[k] === 'string' && row[k].trim().length > 0 && row[k].length <= 90,
    )
  )
    return false;
  if (row.partner != null && (typeof row.partner !== 'string' || row.partner.length > 90))
    return false;
  if (row.age != null && (!Number.isInteger(row.age) || row.age < 10 || row.age > 65)) return false;
  if (
    row.previous != null &&
    (!Number.isInteger(row.previous) || row.previous < 0 || row.previous > 30)
  )
    return false;
  if (row.lmp && !menstrualDate(row.lmp, 'en')) return false;
  if (row.phone && !/^\+?[\d -]{7,18}$/.test(row.phone)) return false;
  return ['caesarean', 'stillbirth', 'miscarriage'].every(
    (k) => row[k] == null || typeof row[k] === 'boolean',
  );
}
