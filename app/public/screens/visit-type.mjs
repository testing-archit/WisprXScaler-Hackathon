import { schedule, dueDate } from '../immunisation.mjs';
import { typeFields, numericExtra, doses } from '../visit-types.mjs';
import { ui, escape, state } from '../state.mjs';
import { option } from './home.mjs';
export function extraLabel(key) {
  return key === 'doseStatus' ? ui('immunisation') : ui(key);
}
export function extraDisplay(key, val) {
  if (typeof val === 'boolean') return ui(val ? 'yesValue' : 'noValue');
  if (key === 'doseStatus') return ui(val);
  return String(val);
}
export function typeControls(draft) {
  const type = draft.type || 'anc',
    fields = typeFields[type];
  return (
    '<label>' +
    ui('visitType') +
    '<select id="visitType">' +
    Object.keys(typeFields)
      .map((k) => option(k, ui(k), type))
      .join('') +
    '</select></label>' +
    fields
      .map((k) => {
        const value = draft.extra?.[k] ?? '';
        let control;
        if (k === 'birthDate')
          control = '<input type="date" data-extra="birthDate" value="' + escape(value) + '">';
        else if (k in numericExtra)
          control =
            '<input type="number" step="any" data-extra="' + k + '" value="' + escape(value) + '">';
        else {
          const opts =
            k === 'doseName'
              ? doses
              : k === 'doseStatus'
                ? ['given', 'pendingDose']
                : ['true', 'false'];
          control =
            '<select data-extra="' +
            k +
            '">' +
            option('', ui('unstated'), String(value)) +
            opts
              .map((opt) =>
                option(
                  opt,
                  k === 'doseName'
                    ? opt
                    : k === 'doseStatus'
                      ? ui(opt)
                      : ui(opt === 'true' ? 'yesValue' : 'noValue'),
                  String(value),
                ),
              )
              .join('') +
            '</select>';
        }
        return '<label>' + extraLabel(k) + control + '</label>';
      })
      .join('')
  );
}
export function scheduleHtml(visit) {
  if (visit.type !== 'immunisation') return '';
  const birth = visit.extra?.birthDate;
  const history = birth
    ? state.visits.filter((v) => v.person === visit.person && v.extra?.birthDate === birth)
    : [];
  const html = schedule
    .map(([unit, from, to, doses]) => {
      const label = from + (from === to ? '' : '–' + to) + ' ' + ui(unit);
      const date = birth ? dueDate(birth, unit, from) : '';
      const status = doses.map((dose) => {
        const record = history.find((v) => v.extra.doseName === dose);
        return dose + (record ? ' · ' + ui(record.extra.doseStatus) : '');
      });
      return (
        '<li>' + escape(label) + ' ' + escape(date) + ' · ' + escape(status.join(', ')) + '</li>'
      );
    })
    .join('');
  return (
    '<details><summary>' +
    ui('schedule') +
    '</summary><ul>' +
    html +
    '</ul><p>' +
    ui('districtDose') +
    '</p></details>'
  );
}
export function readTypeControls(draft) {
  const select = document.getElementById('visitType');
  if (!select) return;
  const next = select.value,
    extra = {};
  document.querySelectorAll('[data-extra]').forEach((input) => {
    const key = input.dataset.extra;
    if (input.value === '' || !typeFields[next].includes(key)) return;
    extra[key] =
      key in numericExtra
        ? Number(input.value)
        : key.startsWith('dose') || key === 'birthDate'
          ? input.value
          : input.value === 'true';
  });
  draft.type = next;
  draft.extra = extra;
}
