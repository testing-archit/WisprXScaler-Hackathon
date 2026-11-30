import { ncdStatus, signs as allSigns } from './cbac.mjs';
import { depthText } from './i18n/depth.mjs';
import { dateKey } from './register.mjs';

// One row per adult for the NCD register, for manual entry into the NCD portal.
export function ncdRows(events, people, recordedBy = (h) => h.worker, lang = 'en') {
  const yn = (v) => (v == null ? '' : v ? 'Yes' : 'No');
  return people
    .map((h) => ({ h, st: ncdStatus(events, h) }))
    .filter(({ st }) => st.checklist || st.screening)
    .map(({ h, st }) => {
      const c = st.checklist || {};
      const s = st.screening || {};
      return [
        h.name,
        h.village,
        recordedBy(h),
        c.at ? dateKey(new Date(c.at)) : '',
        c.age ?? h.age ?? '',
        c.waist ?? '',
        c.tobacco ?? '',
        yn(c.alcohol),
        yn(c.inactive),
        yn(c.familyHistory),
        st.score ? st.score.score : '',
        (c.signs || []).filter((x) => allSigns.includes(x)).map((x) => depthText(lang, 'cbacSign_' + x)).join('; '),
        s.at ? dateKey(new Date(s.at)) : '',
        s.systolic != null ? s.systolic + '/' + s.diastolic : '',
        s.sugar ?? '',
        st.sputumSent ? 'Yes' : '',
        st.medicine.map((m) => m.condition + ' ' + dateKey(new Date(m.at))).join('; '),
        st.need ? depthText(lang, 'ncdNeed_' + st.need) : '',
      ];
    });
}
export const ncdHeaders = [
  'Name',
  'Village',
  'ASHA',
  'CBAC date',
  'Age',
  'Waist cm',
  'Tobacco',
  'Alcohol daily',
  'Under 150 min activity',
  'Family history',
  'CBAC score',
  'Part B signs',
  'Screening date',
  'BP',
  'Random blood sugar mg/dL',
  'Sputum sent',
  'Medicine taken',
  'Next action',
];

