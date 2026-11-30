import { alertText, alertLinks } from '../anm-alert.mjs';
import { careText } from '../i18n/care.mjs';
import { findPeople } from '../extract.mjs';
import { reasons } from '../register.mjs';
import { state, escape, label, person, when, toast } from '../state.mjs';
import { sheet } from './frame.mjs';
import { speak } from '../audio.mjs';
import { recordedBy, workerVisits } from './home.mjs';

const ct = (key) => careText(state.language, key);

export function openAlert(visit, read = false) {
  if (!visit) {
    toast(ct('alertNone'));
    speak(ct('alertNone'), state.dictation);
    return;
  }
  const p = person(visit.person);
  const lang = state.dictation;
  const text = alertText(visit, {
    lang,
    name: label(p),
    village: p.village,
    worker: recordedBy(visit),
    time: when(visit.at),
  });
  const phone = localStorage.getItem('saathi-anm') || '';
  sheet(
    ct('alertTitle'),
    '<p class="sub">' +
      ct('alertNote') +
      '</p><pre class="draftbox alert-message" id="alertMessage">' +
      escape(text) +
      '</pre><label>' +
      ct('alertNumber') +
      '<input id="alertNumber" type="tel" autocomplete="tel" value="' +
      escape(phone) +
      '"></label><div class="actions">' +
      '<a class="primary" id="alertWhatsapp" target="_blank" rel="noopener">' +
      ct('alertWhatsapp') +
      '</a><a class="secondary" id="alertSms">' +
      ct('alertSms') +
      '</a></div>',
    'alert',
  );
  const input = document.getElementById('alertNumber');
  const update = () => {
    const links = alertLinks(text, input.value);
    document.getElementById('alertWhatsapp').href = links.whatsapp;
    document.getElementById('alertSms').href = links.sms;
  };
  input.oninput = () => {
    // Shared with the ANM number on the 108 screen.
    localStorage.setItem('saathi-anm', input.value.replace(/[ -]/g, ''));
    update();
  };
  update();
  if (read) speak(text, lang);
}

// "ANM ko bhejo": the named woman's latest flagged visit, else the open
// visit, else her most recent flagged visit awaiting review.
export function alertFor(words) {
  const mine = workerVisits().filter((v) => reasons(v).length);
  const people = new Set(findPeople(words).map((p) => p.id));
  const latest = (list) => [...list].sort((a, b) => b.at.localeCompare(a.at))[0];
  if (people.size) return latest(mine.filter((v) => people.has(v.person)));
  const open = mine.find((v) => v.id === state.activeVisit);
  return open || latest(mine.filter((v) => !v.reviewed));
}
