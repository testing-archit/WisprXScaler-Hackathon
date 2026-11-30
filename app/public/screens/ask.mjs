import { ask, answerText } from '../ask.mjs';
import { depthText } from '../i18n/depth.mjs';
import { state, escape, action } from '../state.mjs';
import { sheet } from './frame.mjs';
import { speak } from '../audio.mjs';
import { listenOnce } from '../voice/one-shot.mjs';

const dt = (key, values) => depthText(state.dictation, key, values);

export function openAsk(question = '') {
  const lang = state.dictation;
  const result = question ? ask(question) : null;
  const answer = result ? answerText(result.best, lang) : '';
  const examples = ['askEx1', 'askEx2', 'askEx3', 'askEx4']
    .map((k) => '<button type="button" class="chip" data-act="askExample" data-q="' + escape(dt(k)) + '">' + escape(dt(k)) + '</button>')
    .join('');
  sheet(
    dt('askTitle'),
    '<p class="sub">' +
      escape(dt('askHint')) +
      '</p><div class="actions">' +
      action('askListen', dt('askSpeak'), 'mic', 'primary') +
      '</div><form id="askForm" class="iv-typed"><label>' +
      escape(dt('askType')) +
      '<input name="q" autocomplete="off" value="' +
      escape(question) +
      '"></label><button class="secondary" type="submit">' +
      escape(dt('askSend')) +
      '</button></form>' +
      (result
        ? '<section class="ask-answer' +
          (result.best ? '' : ' unknown') +
          '" aria-live="polite"><small>' +
          escape(dt('askYou', { q: question })) +
          '</small><p>' +
          escape(answer) +
          '</p>' +
          (result.best ? '<small class="source">' + escape(dt('askSource', { s: result.best.source })) + '</small>' : '') +
          '</section>' +
          (result.others.length
            ? '<p class="sub">' +
              escape(dt('askRelated')) +
              '</p><div class="chips">' +
              result.others
                .map((o) => '<button type="button" class="chip" data-act="askEntry" data-id="' + o.id + '">' + escape(answerText(o, lang).split(/[।.]/)[0]) + '</button>')
                .join('') +
              '</div>'
            : '')
        : '<p class="sub">' + escape(dt('askExamples')) + '</p><div class="chips">' + examples + '</div>'),
    'ask',
  );
  if (result) speak(answer, lang);
}

export async function askByVoice() {
  try {
    const words = await listenOnce();
    if (words) openAsk(words);
  } catch {
    /* No speech was heard; the box and the examples still work. */
  }
}

document.addEventListener('submit', (e) => {
  if (e.target.id !== 'askForm') return;
  e.preventDefault();
  const q = e.target.elements.q.value.trim();
  if (q) openAsk(q);
});
