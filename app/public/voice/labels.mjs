import { speak } from '../audio.mjs';
import { state, ui } from '../state.mjs';
import { icon } from '../icons.mjs';
// Tap-to-hear buttons beside every label help workers who read slowly, but they
// double the clutter for everyone else, so they are a setting in the top bar.
export const labelsAloud = () => localStorage.getItem('saathi-labels-aloud') === '1';
export function attachReaders(root) {
  if (!root || !labelsAloud()) return;
  for (const label of root.querySelectorAll(
    'h1,h2,h3,label,summary,.metric small,button[data-act],a[href^="tel:"],.status,.topname',
  )) {
    if (label.dataset.reader || label.classList.contains('read-label')) continue;
    const copy = label.cloneNode(true);
    copy.querySelectorAll('select,input,button,svg,small').forEach((el) => el.remove());
    const text = (label.getAttribute('aria-label') || copy.textContent).trim();
    if (!text) continue;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'read-label';
    button.innerHTML = icon('sound');
    button.setAttribute('aria-label', ui('readAloud') + ' · ' + text);
    button.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      speak(text, state.language);
    };
    label.dataset.reader = '1';
    if (label.matches('label')) {
      const wrapper = document.createElement('div');
      wrapper.className = 'spoken-label' + (label.classList.contains('wide') ? ' wide' : '');
      label.before(wrapper);
      wrapper.append(label, button);
    } else if (label.closest('nav') || label.matches('.visitrow')) {
      const group = document.createElement('div');
      group.className = 'spoken-action';
      label.before(group);
      group.append(label, button);
    } else if (label.matches('button,a,summary')) label.after(button);
    else label.append(button);
  }
}
