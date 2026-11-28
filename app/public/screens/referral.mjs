import { state, ui, person, label, escape, summary, action, idkey, toast } from '../state.mjs';
import { choices, languagePack, translated } from '../i18n/catalog.mjs';
import { findFlags } from '../rules.config.mjs';
import { sheet } from './frame.mjs';
import { option, recordedBy } from './home.mjs';
import { stages } from '../referrals.mjs';
import { speak } from '../audio.mjs';
import { listenOnce } from '../voice/one-shot.mjs';
import { commandFor } from '../voice/commands.mjs';
import { put } from '../storage.mjs';
import { sync } from '../sync.mjs';
export function referral(visit, desired, voice = false) {
  if (!visit || !findFlags(visit).length) return;
  const household = person(visit.person),
    current = state.language;
  let facility = localStorage.getItem('saathi-facility-language') || current;
  function slip(code) {
    const pack = languagePack(code),
      lines = [
        pack.ui.referralSlip,
        label(household) + ' · ' + household.village,
        pack.ui.workerName + ' · ' + recordedBy(visit),
        pack.ui.visitDate + ' · ' + new Date(visit.at).toLocaleDateString(pack.browserCode),
        pack.ui.findings + ' · ' + summary(visit, code),
        ...findFlags(visit).map((r) => r.label[pack.code]),
        pack.ui.status + ' · ' + pack.ui[visit.referral || 'noReferral'],
      ];
    return lines.join('\n');
  }
  function draw() {
    const text = [...new Set([current, facility])].map(slip).join('\n\n');
    sheet(
      ui('referralSlip'),
      '<article class="referral-print"><pre>' +
        escape(text) +
        '</pre></article><label>' +
        ui('facilityLanguage') +
        '<select id="facilityLanguage">' +
        [...choices].map(([k, p]) => option(k, p.name, facility)).join('') +
        '</select></label><label>' +
        ui('status') +
        '<select id="referralStatus">' +
        stages.map((k) => option(k, ui(k), desired || visit.referral || 'referred')).join('') +
        '</select></label><div class="actions">' +
        action('saveReferral', ui('saveStatus'), 'check', 'primary') +
        action('printReferral', ui('printSlip')) +
        action('shareReferral', ui('shareSlip')) +
        '</div>',
      'referral',
    );
    document.getElementById('facilityLanguage').onchange = (e) => {
      facility = e.target.value;
      localStorage.setItem('saathi-facility-language', facility);
      draw();
    };
    document.getElementById('referralStatus').onchange = (e) => (desired = e.target.value);
    document.querySelector('[data-act="printReferral"]').onclick = () => window.print();
    document.querySelector('[data-act="shareReferral"]').onclick = async () => {
      try {
        if (navigator.share) await navigator.share({ title: ui('referralSlip'), text });
        else await navigator.clipboard.writeText(text);
      } catch {}
    };
    async function save() {
      const status = document.getElementById('referralStatus').value;
      const event = { id: crypto.randomUUID(), visitId: visit.id, status, confirmed: true };
      await put(idkey('referral', event.id), event);
      await sync();
      visit = state.visits.find((v) => v.id === visit.id) || visit;
      draw();
      toast(ui(status));
    }
    document.querySelector('[data-act="saveReferral"]').onclick = save;
    if (voice) {
      voice = false;
      speak(
        label(household) + '. ' + ui(desired) + '. ' + ui('confirmPrompt'),
        current,
        async () => {
          try {
            const answer = await listenOnce();
            if (state.stage === 'referral' && commandFor(answer, current) === 'yes') await save();
          } catch {}
        },
      );
    }
  }
  draw();
}
