// Age windows from the MoHFW National Immunization Schedule. JE is district-specific.
export const schedule = [
  ['daysUnit', 0, 0, ['BCG', 'OPV 0', 'Hep B birth']],
  ['weeksUnit', 6, 6, ['OPV 1', 'Pentavalent 1', 'RVV 1', 'fIPV 1', 'PCV 1']],
  ['weeksUnit', 10, 10, ['OPV 2', 'Pentavalent 2', 'RVV 2']],
  ['weeksUnit', 14, 14, ['OPV 3', 'Pentavalent 3', 'RVV 3', 'fIPV 2', 'PCV 2']],
  ['monthsUnit', 9, 12, ['MR 1', 'PCV booster', 'fIPV 3', 'JE 1']],
  ['monthsUnit', 16, 24, ['MR 2', 'JE 2', 'DPT booster 1', 'OPV booster']],
  ['yearsUnit', 5, 6, ['DPT booster 2']],
  ['yearsUnit', 10, 10, ['Td 10']],
  ['yearsUnit', 16, 16, ['Td 16']],
];
export function dueDate(birth, unit, count) {
  const d = new Date(birth + 'T00:00:00Z');
  if (!Number.isFinite(+d)) return '';
  if (unit === 'weeksUnit' || unit === 'daysUnit')
    d.setUTCDate(d.getUTCDate() + count * (unit === 'weeksUnit' ? 7 : 1));
  else {
    const day = d.getUTCDate();
    d.setUTCDate(1);
    d.setUTCMonth(d.getUTCMonth() + count * (unit === 'yearsUnit' ? 12 : 1));
    d.setUTCDate(
      Math.min(day, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()),
    );
  }
  return d.toISOString().slice(0, 10);
}
