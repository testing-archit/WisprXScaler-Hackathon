import { gather, review, guide, setup, newDraft, formIssue } from '../screens/visit.mjs';
import { state, summary, ui, toast, $, idkey } from '../state.mjs';
import { translated } from '../i18n/catalog.mjs';
import { speak } from '../audio.mjs';
import { startListening } from './capture.mjs';
import { normalize, findPeople, extract } from '../extract.mjs';
import { commandFor } from './commands.mjs';
import { closeSheet, navigateTo, endMedia } from '../screens/frame.mjs';
import { readPlan, detail } from '../screens/detail.mjs';
import { validate } from '../register.mjs';
import { confirmLocal } from '../storage.mjs';
import { sync } from '../sync.mjs';

function readDraft(listenAfter = false) {
  gather();
  const token = state.session,
    msg =
      summary(state.draft, state.dictation) + ' ' + translated(state.dictation, 'confirmPrompt');
  speak(msg, state.dictation, () => {
    if (listenAfter && token === state.session && state.stage === 'review') startListening(true);
  });
}
function processWords(words, correction = false, autoRead = true) {
  const text = normalize(words),
    command = commandFor(words, state.dictation);
  if (command === 'stop') {
    state.voiceMode = false;
    if (correction) review();
    else closeSheet();
    return;
  }
  if (command === 'back') {
    if (correction) review();
    else navigateTo('home');
    return;
  }
  if (command === 'help') {
    guide();
    speak(ui('commandHelp'), state.dictation);
    return;
  }
  if (correction && command === 'yes') {
    saveVisit();
    return;
  }
  if (correction && command === 'repeat') {
    review(true);
    return;
  }
  if (
    !correction &&
    /(?:tomorrow|कल|kal)/u.test(text) &&
    /(?:किस|घर|visit|visits|kiske|plan|सूची)/u.test(text) &&
    !/(?:next visit|agli visit|अगली)/u.test(text)
  ) {
    state.dateFilter = 'tomorrow';
    navigateTo('follow');
    readPlan();
    return;
  }
  if (!correction && /(?:last visit|पिछली|पिछला|pichhli|pichli)/u.test(text)) {
    const found = findPeople(words),
      last = state.visits.find((v) => found.length === 1 && v.person === found[0].id);
    if (last) {
      detail(last.id);
      speak(summary(last, state.dictation), state.dictation);
    } else {
      toast(ui('couldNotIdentifyAPreviousVisit'));
      setup();
    }
    return;
  }
  if (!correction) {
    state.draft = newDraft();
    state.draft.engine = state.lastEngine;
  }
  const changes = extract(words, correction ? state.draft.symptoms : [], state.dictation);
  if (correction && !Object.keys(changes).length) {
    state.message = ui('noFieldChangeRecognisedSpeakTheFieldAndValue');
    state.voiceMode = false;
  } else
    state.message = Object.keys(changes).length
      ? ''
      : ui('checkTheTranscriptAndFillTheFieldsYouHeard');
  Object.assign(state.draft, changes);
  state.draft.heard = correction ? (state.draft.heard + ' / ' + words).slice(-3500) : words;
  review(autoRead);
}
async function saveVisit() {
  if (state.saving || !state.draft) return;
  gather();
  const problem = validate(state.draft);
  if (problem) {
    state.message = formIssue(problem);
    state.voiceMode = false;
    review();
    $('v-' + problem)?.focus();
    return;
  }
  state.saving = true;
  endMedia();
  try {
    const { heard, ...values } = state.draft;
    await confirmLocal(
      idkey('outbox', state.draft.id),
      { ...values, transcript: heard, language: state.dictation, confirmed: true },
      state.originAudio ? idkey('audio', state.originAudio) : null,
    );
    const id = state.draft.id;
    state.originAudio = null;
    state.draft = null;
    closeSheet();
    await sync();
    const pending = state.confirmed.some((v) => v.id === id);
    const msg = pending
      ? ui('visitConfirmedOnDeviceItWillSyncWhenConnected')
      : ui('visitConfirmedAndSynced');
    toast(msg);
    speak(msg, state.language);
  } catch {
    state.message = ui('deviceStorageCouldNotSaveThisVisitKeepIt');
    if (state.draft) review();
  } finally {
    state.saving = false;
  }
}

export { readDraft, processWords, saveVisit };
