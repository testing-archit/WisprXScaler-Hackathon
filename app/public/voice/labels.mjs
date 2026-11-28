import { speak } from '../audio.mjs';
import { state, ui } from '../state.mjs';
import { icon } from '../icons.mjs';
export function attachReaders(root) {
  for (const label of root.querySelectorAll(
    'h1,h2,h3,label,.metric small,button[data-act],.status',
  )) {
    if (
      label.dataset.reader ||
      label.classList.contains('read-label') ||
      label.closest('.visitrow')
    )
      continue;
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
    } else if (label.matches('button')) label.after(button);
    else label.append(button);
  }
}
