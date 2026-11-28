import { earnedActivities } from '../incentives.config.mjs';
import { workerVisits } from './home.mjs';
import { households, workers } from '../register.mjs';
import { state, label, person, ui, escape } from '../state.mjs';
import { sheet } from './frame.mjs';
import { speak } from '../audio.mjs';
export function earnings() {
  const rows = earnedActivities(households, workerVisits(), state.worker || workers[0], new Date());
  const total = ui('monthlyTotal', { amount: rows.reduce((n, row) => n + row.amount, 0) });
  sheet(
    ui('incentives'),
    '<h3>' +
      escape(total) +
      '</h3><p>' +
      ui('incentiveNote') +
      '</p><ul>' +
      rows
        .map(
          (r) =>
            '<li>' +
            escape(label(person(r.person))) +
            ' · ' +
            ui(r.key === 'registration' ? 'registerWoman' : r.key) +
            ' · ₹' +
            r.amount +
            '</li>',
        )
        .join('') +
      '</ul>',
    'earnings',
  );
  speak(total + '. ' + ui('incentiveNote'), state.language);
}
