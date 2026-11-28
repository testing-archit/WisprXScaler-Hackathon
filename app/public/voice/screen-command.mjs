import { state, ui, toast } from '../state.mjs';
import { speak, stopReading } from '../audio.mjs';
import { listenOnce } from './one-shot.mjs';
import { commandFor } from './commands.mjs';
import { closeSheet, navigateTo } from '../screens/frame.mjs';
import { processWords, readDraft } from './flow.mjs';
export async function screenCommand() {
  const stage = state.stage,
    token = state.session;
  const root = document.querySelector('dialog[open]') || document.getElementById('main');
  const title = root.querySelector('h1,h2')?.textContent.trim() || '';
  try {
    const words = await listenOnce();
    if (token !== state.session || stage !== state.stage) return;
    const command = commandFor(words, state.language);
    if (command === 'stop') {
      stopReading();
      if (stage) closeSheet();
      return;
    }
    if (command === 'back' || command === 'no') {
      if (stage) closeSheet();
      else navigateTo('home');
      return;
    }
    if (command === 'help' || command === 'repeat') {
      if (stage === 'review' && command === 'repeat') readDraft(true);
      else speak(title + '. ' + ui('commandHelp'), state.language);
      return;
    }
    if (stage === 'review') {
      await processWords(words, true);
      return;
    }
    if (command === 'yes') {
      const confirm = root.querySelector(
        '[data-act="regConfirm"],[data-act="saveReferral"],[data-act="switchDetected"],[data-act="resumeUrgent"]',
      );
      confirm?.click();
      return;
    }
    if (!stage && !command) await processWords(words, false, true);
  } catch {
    toast(ui('retryClear'));
  }
}
