import { startLive } from './voice/live.mjs';
import { attachReaders, labelsAloud } from './voice/labels.mjs';
import { screenCommand } from './voice/screen-command.mjs';
import { showTranslation } from './screens/translation.mjs';
import { sampleVisit } from './demo-data.mjs';
import { languagePack } from './i18n/catalog.mjs';
import { earnings } from './screens/earnings.mjs';
import { referral } from './screens/referral.mjs';
import { emergencyCard } from './screens/emergency.mjs';
import { registration } from './screens/registration.mjs';
import {
  navPages,
  openLanguagePicker,
  state,
  $,
  ui,
  escape,
  action,
  summary,
  idkey,
  toast,
  space,
  preference,
} from './state.mjs';
import { navigateTo, closeSheet, endMedia, sheet, render } from './screens/frame.mjs';
import {
  setup,
  trackVoice,
  typed,
  review,
  gather,
  uiField,
  guide,
  flagsHtml,
} from './screens/visit.mjs';
import { playSample, startListening, resumeClip, handleAudio } from './voice/capture.mjs';
import { processWords, saveVisit, readDraft } from './voice/flow.mjs';
import { api, sync, loadRegister } from './sync.mjs';
import { detail, readPlan, downloadCSV, downloadRCH } from './screens/detail.mjs';
import { speak, stopReading } from './audio.mjs';
import { get, remove, put } from './storage.mjs';
import { filteredRows } from './screens/supervisor.mjs';
import { screeningCard, updateTask, speakTask } from './screens/care.mjs';
import { playBriefing, briefOnFirstTap } from './screens/briefing.mjs';
import { askQueue, readSummary } from './screens/anm-voice.mjs';
import { openAlert } from './screens/anm-alert.mjs';
import { openMother, readProfile, visitsOf } from './screens/mother.mjs';
import { startInterview, interviewTap } from './screens/interview.mjs';
import { openCounsel, playAll, playOne } from './screens/counsel.mjs';
import { voiceNoteToWav } from './voice/voice-note.mjs';
import { openAsk, askByVoice } from './screens/ask.mjs';
import { openStock, stockByVoice } from './screens/stock.mjs';
import { fpByVoice } from './screens/fp.mjs';
import { cbacByVoice, downloadNcd } from './screens/cbac.mjs';
import { growthByVoice } from './screens/growth.mjs';
import { answers, answerText } from './ask.mjs';
import { depthText } from './i18n/depth.mjs';
import { reasons } from './register.mjs';

document.addEventListener('pointerdown', briefOnFirstTap, true);
document.addEventListener('click', async (e) => {
  const button = e.target.closest('[data-act]');
  if (!button) return;
  const act = button.dataset.act;
  if (button.dataset.view && act !== 'registerView') state.registerView = button.dataset.view;
  if (navPages.some((n) => n[0] === act)) {
    navigateTo(act);
    return;
  }
  try {
    switch (act) {
      case 'close':
        closeSheet();
        break;
      case 'language':
        openLanguagePicker();
        break;
      case 'live':
        startLive();
        break;
      case 'signOut':
        // No accounts in the demo: forget the chosen role and language, keep the practice register.
        endMedia();
        closeSheet();
        localStorage.removeItem('saathi-language');
        localStorage.removeItem('saathi-supervisor-language');
        state.page = 'home';
        render();
        openWelcome();
        break;
      case 'demoTour':
        sheet(
          ui('demoTour'),
          '<p>' +
            ui('demoIntro') +
            '</p>' +
            action('tourStart', ui('continueTour'), 'mic', 'primary'),
          'tour',
        );
        break;
      case 'tourStart':
        state.dictation = state.language;
        state.touring = true;
        state.voiceMode = false;
        state.awaitingField = null;
        state.lastEngine = '';
        await processWords(sampleVisit(languagePack(state.language)), false, true);
        break;
      case 'earnings':
        earnings();
        break;
      case 'registerWoman':
        registration();
        break;
      case 'record':
        state.draft = null;
        state.originAudio = null;
        state.lastEngine = '';
        state.awaitingField = null;
        state.skipFields = [];
        await startListening();
        break;
      case 'command':
        await screenCommand();
        break;
      case 'example':
        setup(true);
        break;
      case 'fixture':
        trackVoice();
        state.lastEngine = 'Practice transcript';
        await processWords(state.dictation === 'hi'
          ? 'सुनीता देवी, सातवां महीना, बीपी एक सौ चालीस बाय नब्बे, पैरों में सूजन, आयरन की गोली नहीं ले रही।'
          : 'Sunita Devi, seventh month, BP 140 by 90, swelling in feet, not taking iron tablets.', false, false);
        break;
      case 'labelsAloud':
        localStorage.setItem('saathi-labels-aloud', labelsAloud() ? '0' : '1');
        render();
        if (state.stage) attachReaders($('sheetBody'));
        break;
      case 'alertAnm':
        openAlert(
          state.page === 'mother' && !state.stage
            ? visitsOf(state.activeMother).filter((v) => reasons(v).length).at(-1)
            : state.visits.find((v) => v.id === state.activeVisit),
        );
        break;
      case 'anmSummary':
        button.disabled = true;
        try {
          await readSummary();
        } finally {
          button.disabled = false;
        }
        break;
      case 'anmVoice':
        button.disabled = true;
        try {
          await askQueue();
        } finally {
          button.disabled = false;
        }
        break;
      case 'briefing':
        playBriefing();
        break;
      case 'speakTask':
        button.disabled = true;
        try {
          await speakTask();
        } finally {
          button.disabled = false;
        }
        break;
      case 'completeTask':
        button.disabled = true;
        await updateTask(true);
        if (state.stage === 'detail') detail(state.activeVisit);
        break;
      case 'playSample':
        await playSample();
        break;
      case 'listen':
        await startListening();
        break;
      case 'correct':
        await startListening(true);
        break;
      case 'finish':
        state.stopMic?.();
        break;
      case 'type':
        trackVoice();
        typed();
        break;
      case 'editCorrection':
        typed(true);
        break;
      case 'backReview':
        review();
        break;
      case 'parseText':
      case 'applyText':
        if ($('words').value.trim()) processWords($('words').value.trim(), act === 'applyText');
        else $('words').focus();
        break;
      case 'suggest': {
        gather();
        endMedia();
        state.voiceMode = false;
        const token = state.session;
        const transcript = state.draft.heard;
        button.disabled = true;
        button.textContent = ui('checkingTranscript');
        try {
          const result = await api('suggest?lang=' + state.dictation, {
            method: 'POST',
            body: transcript,
          });
          if (token !== state.session || state.stage !== 'review') break;
          gather();
          state.suggestions = Object.fromEntries(
            Object.entries(result).filter(([k]) => state.draft[k] == null),
          );
          if (!Object.keys(state.suggestions).length) {
            state.message = ui('noAdditionalMeasurementsFound');
            review();
            break;
          }
          sheet(
            ui('checkSuggestedFields'),
            Object.entries(state.suggestions)
              .map(
                ([k, item]) =>
                  '<div class="field"><b>' +
                  uiField()[k] +
                  ' · ' +
                  escape(item.value) +
                  '</b><blockquote class="transcript">' +
                  escape(item.quote) +
                  '</blockquote></div>',
              )
              .join('') +
              '<div class="actions">' +
              action('applySuggestions', ui('useTheseFields'), 'check', 'primary') +
              action('backReview', ui('keepMyFields')) +
              '</div>',
            'suggestions',
          );
        } catch {
          if (token === state.session) {
            state.message = ui('geminiUnavailableContinueCheckingTheVisitFields');
            review();
          }
        }
        break;
      }
      case 'applySuggestions':
        for (const [k, item] of Object.entries(state.suggestions))
          if (state.draft[k] == null) state.draft[k] = item.value;
        state.suggestions = {};
        state.message = '';
        review(true);
        break;
      case 'help':
        guide();
        break;
      case 'save':
        await saveVisit();
        break;
      case 'read':
        readDraft();
        break;
      case 'detail':
        detail(button.dataset.id);
        break;
      case 'supView':
        state.supView = button.dataset.view;
        render();
        break;
      case 'drill':
        state.anDrill = { kind: button.dataset.kind, value: button.dataset.value };
        render();
        $('drillPanel')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
        break;
      case 'clearDrill':
        state.anDrill = null;
        render();
        break;
      case 'registerView':
        state.registerView = button.dataset.view;
        state.search = '';
        render();
        break;
      case 'mother':
        closeSheet();
        openMother(button.dataset.id);
        render();
        // From the children list, go straight to that child.
        if (button.dataset.child) $('child-' + button.dataset.child)?.scrollIntoView({ block: 'start' });
        else window.scrollTo(0, 0);
        break;
      case 'readProfile':
        readProfile();
        break;
      case 'growthListen':
        await growthByVoice();
        break;
      case 'ncdCsv':
        downloadNcd();
        break;
      case 'cbacListen':
        await cbacByVoice();
        break;
      case 'fpListen':
        await fpByVoice();
        break;
      case 'stock':
        openStock();
        break;
      case 'stockListen':
        await stockByVoice();
        break;
      case 'ask':
        openAsk();
        break;
      case 'askListen':
        await askByVoice();
        break;
      case 'askExample':
        openAsk(button.dataset.q);
        break;
      case 'askEntry': {
        const entry = answers.find((a) => a.id === button.dataset.id);
        if (entry) speak(answerText(entry, state.dictation), state.dictation);
        break;
      }
      case 'voiceNote':
        $('voiceNoteFile')?.click();
        break;
      case 'counsel':
        await openCounsel(
          button.dataset.id || state.activeMother || state.visits.find((v) => v.id === state.activeVisit)?.person,
        );
        break;
      case 'counselAll':
        playAll();
        break;
      case 'counselOne':
        playOne(button.dataset.id);
        break;
      case 'interview':
      case 'interviewFor':
        if (act === 'interviewFor') state.prefillPerson = state.activeMother;
        endMedia();
        state.draft = null;
        state.originAudio = null;
        state.lastEngine = '';
        state.awaitingField = null;
        state.skipFields = [];
        void startInterview();
        break;
      case 'ivYes':
      case 'ivNo':
      case 'ivSkip':
      case 'ivRepeat':
      case 'ivStop':
      case 'ivResume':
        interviewTap(
          '',
          { ivYes: 'yes', ivNo: 'no', ivSkip: 'skip', ivRepeat: 'repeat', ivStop: 'finish', ivResume: 'resume' }[act],
        );
        break;
      case 'recordFor':
        // The new draft starts with her chosen, so the ASHA need not say the name.
        state.prefillPerson = state.activeMother;
        state.draft = null;
        state.originAudio = null;
        state.lastEngine = '';
        state.awaitingField = null;
        state.skipFields = [];
        await startListening();
        break;
      case 'referral':
        referral(state.visits.find((v) => v.id === state.activeVisit));
        break;
      case 'readDetail':
        speak(
          summary(
            state.visits.find((v) => v.id === state.activeVisit),
            state.dictation,
          ),
          state.dictation,
        );
        break;
      case 'translate':
        await showTranslation(state.visits.find((v) => v.id === state.activeVisit));
        break;
      case 'readPlan':
        readPlan();
        break;
      case 'csv':
        downloadCSV();
        break;
      case 'rch':
        downloadRCH();
        break;
      case 'resume':
        await resumeClip(button.dataset.id);
        break;
      case 'retryAudio': {
        const clip = await get(idkey('audio', state.originAudio));
        if (clip) await handleAudio(clip.blob, clip.correction, state.session, clip.local);
        break;
      }
      case 'discardClip':
        sheet(
          ui('discardThisRecording'),
          '<p class="sub">' +
            ui('theSavedAudioWillBeRemovedFromThisDevice') +
            '</p><div class="actions">' +
            action('confirmDiscard', ui('discard'), 'close', 'primary') +
            action('cancelDiscard', ui('keepRecording')) +
            '</div>',
          'discard',
        );
        break;
      case 'cancelDiscard':
        await resumeClip(state.originAudio);
        break;
      case 'confirmDiscard':
        await remove(idkey('audio', state.originAudio));
        closeSheet();
        break;
      case 'markReviewed':
        button.disabled = true;
        await put(idkey('review', state.activeVisit), state.activeVisit);
        await sync();
        if (state.stage === 'detail') detail(state.activeVisit);
        toast(ui('reviewRecorded'));
        break;
      case 'share': {
        const url = new URL(location.pathname, location.origin);
        url.hash = 'register=' + space;
        sheet(
          ui('pairADemoDevice'),
          '<p class="sub">' +
            ui('openThisLinkOnTheSecondDeviceToSee') +
            '</p><input readonly id="shareUrl" class="draftbox" value="' +
            escape(url.href) +
            '">' +
            action('copyLink', ui('copyLink'), 'copy', 'primary'),
          'share',
        );
        break;
      }
      case 'copyLink':
        await navigator.clipboard.writeText($('shareUrl').value);
        toast(ui('pairingLinkCopied'));
        break;
    }
  } catch {
    button.disabled = false;
    toast(ui('actionCouldNotFinishCheckTheConnectionAndRetry'));
  }
});
document.addEventListener('submit', async (e) => {
  if (e.target.id !== 'assignTask') return;
  e.preventDefault();
  const submit = e.submitter;
  submit.disabled = true;
  try {
    await updateTask(false);
    if (state.stage === 'detail') detail(state.activeVisit);
  } catch (err) {
    toast(err.status ? err.message : ui('actionCouldNotFinishCheckTheConnectionAndRetry'));
  } finally {
    submit.disabled = false;
  }
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'search') {
    state.search = e.target.value;
    $('rowlist').innerHTML = filteredRows();
    attachReaders($('rowlist'));
  }
  if (state.stage === 'review' && e.target.closest('#sheetBody')) {
    gather();
    $('flags').innerHTML = screeningCard(state.draft, false) + flagsHtml(reasons(state.draft));
    if (emergencyCard(state.draft, () => review())) return;
    state.message = '';
    $('problem').textContent = '';
    stopReading();
  }
});
document.addEventListener('change', (e) => {
  if (e.target.id === 'voiceNoteFile') {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) void useVoiceNote(file);
    return;
  }
  const value = e.target.value;
  switch (e.target.id) {
    case 'demoWorker':
      state.worker = value;
      localStorage.setItem('saathi-worker', value);
      break;
    case 'visitType':
      gather();
      review();
      return;
    case 'engine':
    case 'voiceLang':
      trackVoice();
      return;
    case 'listFilter':
      state.listFilter = value;
      break;
    case 'dateFilter':
      state.dateFilter = value;
      break;
    case 'anWorker':
      state.anWorker = value;
      state.anDrill = null;
      break;
    case 'villageFilter':
    case 'workerFilter':
    case 'referralFilter':
      state[e.target.id] = value;
      break;
    case 'reviewFilter':
      state.reviewFilter = value;
      break;
    case 'reasonFilter':
      state.reasonFilter = value;
      break;
    default:
      return;
  }
  render();
});
$('sheet').addEventListener('cancel', (e) => {
  e.preventDefault();
  closeSheet();
});
window.addEventListener('online', () => sync());
window.addEventListener('offline', () => {
  state.connected = false;
  render();
  speak(ui('networkLater'), state.language);
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) sync();
});
function openWelcome() {
  openLanguagePicker({
    first: true,
    supervisor() {
      localStorage.setItem('saathi-supervisor-language', 'en');
      navigateTo('supervisor');
    },
  });
}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
await loadRegister();
render();
// The stylesheets load without blocking the splash; wait for them before showing the app.
await Promise.all(
  [...document.querySelectorAll('link[rel=stylesheet]')].map((link) =>
    link.sheet ? null : new Promise((done) => {
      link.addEventListener('load', done, { once: true });
      link.addEventListener('error', done, { once: true });
    })),
);
document.getElementById('boot')?.remove();
if (!localStorage.getItem(preference())) openWelcome();
await sync();
setInterval(() => {
  if (!document.hidden && navigator.onLine) sync();
}, 15000);

// A voice note from WhatsApp or the file picker goes through the same
// transcription, check and confirmation as a live recording.
async function useVoiceNote(file) {
  const say = (key) => toast(depthText(state.language, key));
  let note;
  try {
    note = await voiceNoteToWav(file);
  } catch {
    say('voiceNoteBad');
    return;
  }
  if (note.seconds < 0.3) {
    say('voiceNoteShort');
    return;
  }
  if (note.trimmed) say('voiceNoteLong');
  endMedia();
  state.draft = null;
  state.originAudio = null;
  state.lastEngine = '';
  state.awaitingField = null;
  state.skipFields = [];
  state.voiceMode = false;
  await handleAudio(note.blob, false, state.session);
}

// Shared from another app through the installed PWA's share target.
if (new URLSearchParams(location.search).get('shared') === 'audio') {
  history.replaceState(null, '', location.pathname);
  try {
    const cache = await caches.open('saathi-shared');
    const res = await cache.match('/shared-audio');
    if (res) {
      await cache.delete('/shared-audio');
      toast(depthText(state.language, 'voiceNoteShared'));
      await useVoiceNote(new File([await res.blob()], res.headers.get('X-File-Name') || 'note'));
    }
  } catch {
    /* Nothing was shared, or the cache is unavailable. */
  }
}
