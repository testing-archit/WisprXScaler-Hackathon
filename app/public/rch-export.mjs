import { findFlags, ruleLabel } from './rules.config.mjs';

// One row per confirmed antenatal visit, with columns arranged like the RCH
// portal's ANC entry so an operator can copy them across in order. This is an
// export for manual entry, not an integration. Check the column order against
// the state's current RCH template before using it. Demo records have no RCH ID.
export const rchHeaders = [
  'RCH ID',
  'Woman name',
  'Husband name',
  'Mobile number',
  'Village',
  'ASHA name',
  'LMP date',
  'EDD',
  'ANC number',
  'ANC date',
  'Pregnancy weeks',
  'Pregnancy month',
  'Weight (kg)',
  'BP systolic',
  'BP diastolic',
  'Haemoglobin (g/dL)',
  'IFA tablets taken',
  'Td dose',
  'Danger signs',
  'High risk (Y/N)',
  'High risk reasons',
  'Referral status',
  'Follow-up action',
  'Follow-up due date',
  'Follow-up completed',
];

const day = 86400000;
// RCH forms use DD-MM-YYYY.
export function rchDate(value) {
  if (!value) return '';
  const iso = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
  const date = iso ? new Date(iso + 'T00:00:00Z') : new Date(value);
  if (!Number.isFinite(date.getTime())) return '';
  const local = iso
    ? iso
    : new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(date);
  const [y, m, d] = local.split('-');
  return d + '-' + m + '-' + y;
}

function weeks(lmp, at) {
  const start = Date.parse(lmp + 'T00:00:00Z');
  const visit = Date.parse(at);
  if (!Number.isFinite(start) || !Number.isFinite(visit) || visit < start) return '';
  return Math.floor((visit - start) / (7 * day));
}

export function rchRows(visits, person, recordedBy, signName = (k) => k) {
  const anc = visits
    .filter((v) => (v.type || 'anc') === 'anc' && !v.pending)
    .sort((a, b) => a.person.localeCompare(b.person) || a.at.localeCompare(b.at));
  const count = new Map();
  return anc.map((v) => {
    const p = person(v.person) || {};
    const number = (count.get(v.person) || 0) + 1;
    count.set(v.person, number);
    const flags = findFlags(v);
    const task = v.followUp;
    return [
      '',
      p.name,
      p.partner,
      p.phone,
      p.village,
      recordedBy(v),
      rchDate(p.lmp),
      rchDate(p.edd),
      number,
      rchDate(v.at),
      p.lmp ? weeks(p.lmp, v.at) : '',
      v.month,
      v.weight,
      v.systolic,
      v.diastolic,
      v.hb,
      v.iron == null ? '' : v.iron ? 'Yes' : 'No',
      v.extra?.td,
      (v.symptoms || []).map(signName).join('; '),
      flags.length ? 'Y' : 'N',
      flags.map((r) => ruleLabel(r.id, 'en')).join('; '),
      v.referral,
      task?.action,
      rchDate(task?.due),
      task ? (task.completedAt ? 'Yes' : 'No') : '',
    ];
  });
}
