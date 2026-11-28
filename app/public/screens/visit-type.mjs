import { typeFields, numericExtra, doses } from '../visit-types.mjs';
import { ui, escape } from '../state.mjs';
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
        if (k in numericExtra)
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
        : key.startsWith('dose')
          ? input.value
          : input.value === 'true';
  });
  draft.type = next;
  draft.extra = extra;
}
