import { findFlags } from '../rules.config.mjs';
import { languagePack } from '../i18n/catalog.mjs';
import { sheet, endMedia } from './frame.mjs';
import { state, ui, escape, action } from '../state.mjs';
import { speak } from '../audio.mjs';
export function emergencyCard(visit, resume) {
  const urgent = findFlags(visit).filter((rule) => rule.severity === 'urgent');
  if (!urgent.length) return false;
  const signature = urgent
    .map((r) => r.id)
    .sort()
    .join('/');
  if (state.urgentSeen === visit.id + signature) return false;
  state.urgentSeen = visit.id + signature;
  endMedia();
  const code = languagePack(state.language).code;
  const phone = localStorage.getItem('saathi-anm') || '';
  const link = (num) =>
    /^[+]?[0-9]{3,15}$/.test(num)
      ? '<a class="primary" href="tel:' + escape(num) + '">' + ui('callAnm') + '</a>'
      : '';
  const body =
    '<p>' +
    urgent.map((r) => escape(r.label[code])).join(' · ') +
    '</p><a class="primary emergency-call" href="tel:108">' +
    ui('call108') +
    '</a>' +
    '<div id="anmCall">' +
    link(phone) +
    '</div><label>' +
    ui('anmNumber') +
    '<input id="anmNumber" type="tel" value="' +
    escape(phone) +
    '"></label>' +
    action('resumeUrgent', ui('returnToVisit'), 'arrow');
  sheet(ui('call108'), body, 'emergency');
  document.getElementById('anmNumber').oninput = (e) => {
    const val = e.target.value.replace(/[ -]/g, '');
    localStorage.setItem('saathi-anm', val);
    document.getElementById('anmCall').innerHTML = link(val);
  };
  document.querySelector('[data-act="resumeUrgent"]').onclick = resume;
  speak(ui('call108'), state.language);
  return true;
}
