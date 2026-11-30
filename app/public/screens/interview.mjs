import { interviewSteps, answerStep, applyAnswer, implausible } from '../interview.mjs';
import { depthText } from '../i18n/depth.mjs';
import { state, escape, action, label, person, $, toast } from '../state.mjs';
import { sheet } from './frame.mjs';
import { speak, stopReading } from '../audio.mjs';
import { listenOnce } from '../voice/one-shot.mjs';
import { newDraft, review } from './visit.mjs';
import { readDraft } from '../voice/flow.mjs';

const dt = (key, values) => depthText(state.dictation, key, values);
const yesNo = (step) => step.startsWith('sign:') || step === 'iron';
const say = (text) =>
  new Promise((done) => {
    speak(text, state.dictation, done);
    // stopReading() cancels the callback, so a tap also ends the wait.
    const poll = setInterval(() => {
      if (early) {
        clearInterval(poll);
        done();
      }
    }, 100);
    const clear = () => clearInterval(poll);
    setTimeout(clear, 15000);
  });

// Taps and typed answers arrive through the same path as speech.
let tapped = null;
// A tap while the question is still being read is kept, not lost, and cuts the
// question short.
let early = null;
export function interviewTap(words, cmd = null) {
  if (tapped) tapped({ words, cmd });
  else {
    early = { words, cmd };
    stopReading();
  }
}
// A tapped button means exactly what it says, whatever language is set.
function resultFor(step, { words, cmd }) {
  if (cmd === 'yes' || cmd === 'no') return answerStep(step, cmd, 'en');
  if (cmd) return { action: cmd };
  return answerStep(step, words, state.dictation);
}
function nextAnswer() {
  if (early) {
    const answer = early;
    early = null;
    return Promise.resolve(answer);
  }
  return new Promise((resolve) => {
    tapped = (answer) => {
      tapped = null;
      state.stopMic?.(true);
      resolve(answer);
    };
    listenOnce().then(
      (words) => tapped && ((tapped = null), resolve({ words, cmd: null })),
      () => {
        // Without recognition (offline, no permission) the buttons and the box still answer.
        const status = $('ivStatus');
        if (status) status.textContent = dt('ivType');
      },
    );
  });
}

function draw(step, k, n, heard = '') {
  const draft = state.draft;
  const who = draft.person ? label(person(draft.person)) : '';
  sheet(
    dt('ivTitle') + (who ? ' · ' + escape(who) : ''),
    '<div class="iv"><p class="iv-progress">' +
      escape(dt('ivStep', { k, n })) +
      '</p><div class="iv-bar"><b style="width:' +
      ((k - 1) / n) * 100 +
      '%"></b></div><p class="iv-question" id="ivQuestion">' +
      escape(dt('q' + step)) +
      '</p><p class="sub" id="ivStatus" role="status" aria-live="polite">' +
      escape(heard ? dt('ivHeard', { text: heard }) : dt('ivListening')) +
      '</p>' +
      (yesNo(step)
        ? '<div class="actions iv-yesno">' +
          action('ivYes', dt('ivYes'), 'check', 'primary') +
          action('ivNo', dt('ivNo'), 'close', 'secondary') +
          '</div>'
        : '<form class="iv-typed" id="ivTyped"><label>' +
          escape(dt('ivType')) +
          '<input name="answer" autocomplete="off" inputmode="' +
          (step === 'person' ? 'text' : 'decimal') +
          '"></label><button class="secondary" type="submit">' +
          escape(dt('ivSend')) +
          '</button></form>') +
      '<div class="actions iv-controls">' +
      action('ivSkip', dt('ivSkip'), 'arrow', 'textbtn') +
      action('ivRepeat', dt('ivRepeat'), 'sound', 'textbtn') +
      action('ivStop', dt('ivStop'), 'check', 'textbtn') +
      '</div></div>',
    'interview',
  );
}

export async function startInterview() {
  early = null;
  if (!state.draft) state.draft = newDraft();
  state.voiceMode = true;
  const token = ++state.session;
  const steps = interviewSteps(state.draft);
  let heard = '';
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    let tries = 0;
    for (;;) {
      if (token !== state.session) return;
      draw(step, i + 1, steps.length, heard);
      await say(dt('q' + step));
      if (token !== state.session) return;
      const answer = await nextAnswer();
      if (token !== state.session) return;
      heard = answer.cmd ? '' : answer.words;
      const result = resultFor(step, answer);
      if (result.action === 'stop') return finish(token);
      if (result.action === 'repeat') continue;
      if (result.action === 'skip') break;
      if (result.action === 'back' && i > 0) {
        i -= 2;
        break;
      }
      if (result.action === 'unclear') {
        if (++tries >= 2) break;
        await say(dt('ivUnclear'));
        continue;
      }
      if (implausible(step, result.changes)) {
        const value = Object.values(result.changes).join(' / ');
        await say(dt('ivCheck', { value }));
        const check = resultFor('iron', await nextAnswer());
        if (token !== state.session) return;
        if (check.changes?.iron !== true) continue;
      }
      state.draft = applyAnswer(state.draft, result);
      break;
    }
  }
  return finish(token);
}

async function finish(token) {
  if (token !== state.session) return;
  early = null;
  delete state.draft.asked;
  await say(dt('ivDone'));
  if (token !== state.session) return;
  review();
  readDraft(true);
}

document.addEventListener('submit', (e) => {
  if (e.target.id !== 'ivTyped') return;
  e.preventDefault();
  const value = e.target.elements.answer.value.trim();
  if (value) interviewTap(value);
  else toast(dt('ivUnclear'));
});
