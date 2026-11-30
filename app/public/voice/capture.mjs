import { highestSeverity } from '../rules.config.mjs';
import { extractType } from '../visit-types.mjs';
import { listenOnce } from './one-shot.mjs';
import { commandFor } from './commands.mjs';
import { sampleVisit } from '../demo-data.mjs';
import { browserOriginal } from './original.mjs';
import { newId } from '../identity.mjs';
import { recognize, recognitionConstructor } from './browser.mjs';
import { sheet, endMedia, render } from '../screens/frame.mjs';
import { icon } from '../icons.mjs';
import {
  state,
  ui,
  action,
  $,
  escape,
  localOnly,
  idkey,
  speechPath,
  setLanguage,
} from '../state.mjs';
import { gather, trackVoice, review, newDraft } from '../screens/visit.mjs';
import { record, speak } from '../audio.mjs';
import { put, remove, get } from '../storage.mjs';
import { api, loadRegister } from '../sync.mjs';
import { choices, languagePack } from '../i18n/catalog.mjs';
import { processWords } from './flow.mjs';
import { extract } from '../extract.mjs';

function showLevel(token, rms, seconds) {
  if (token !== state.session) return;
  if ($('volume')) $('volume').style.width = Math.min(100, rms * 800) + '%';
  if ($('seconds'))
    $('seconds').textContent =
      Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
}
function busy(title, copy) {
  sheet(
    title,
    '<div class="listen"><span class="micdisc">' +
      icon('mic') +
      '</span><p class="sub">' +
      copy +
      '</p></div>',
    'busy',
  );
}
async function startListening(correction = false, preferOffline = false) {
  if (state.stage === 'review') gather();
  trackVoice();
  endMedia();
  const token = state.session;
  state.voiceMode = true;
  sheet(
    correction ? ui('confirmOrCorrect') : ui('listeningToYourVisit'),
    '<div class="listen"><span class="micdisc">' +
      icon('mic') +
      '</span><h3>' +
      ui('speakWhenReady') +
      '</h3><p class="sub">' +
      (correction ? ui('sayConfirmOrSayTheFieldAndItsNew') : ui('pauseForTwoSecondsToFinish')) +
      '</p><p id="liveWords" aria-live="polite"></p><div class="meter"><i id="volume"></i></div><span id="seconds">0:00</span></div><div class="actions">' +
      action('finish', ui('finishRecording'), 'stop', 'primary') +
      action(correction ? 'editCorrection' : 'type', ui('useTranscript'), 'book') +
      '</div>',
    'listen',
  );
  function urgentSegment(text, engine, getOriginal) {
    if (token !== state.session || state.stage !== 'listen') return;
    const fields = extract(text, correction ? state.draft?.symptoms : [], state.dictation);
    const { extra } = extractType(text, state.dictation, state.draft?.type);
    if (highestSeverity({ ...fields, extra }) === 'urgent') {
      if (!correction && getOriginal) state.originalAudio = getOriginal();
      state.lastEngine = engine;
      void processWords(text, correction, false);
    }
  }
  try {
    const cloud = state.providers.sarvam && !localOnly() && navigator.onLine;
    if (!cloud && !preferOffline && recognitionConstructor() && navigator.onLine) {
      const capture = await browserOriginal((rms, seconds) => showLevel(token, rms, seconds)).catch(
        () => null,
      );
      if (token !== state.session) {
        capture?.cancel();
        return;
      }
      const stopRecognition = recognize(state.dictation, {
        track: capture?.track,
        observed: (text) =>
          urgentSegment(
            text,
            'Browser',
            capture &&
              (() => {
                capture.finish();
                return capture.blob;
              }),
          ),
        silenceMs: Number(localStorage.getItem('saathi-silence-ms')) || 2000,
        interim: (text) => {
          if (token === state.session && $('liveWords')) $('liveWords').textContent = text;
        },
        result: (text) => {
          if (token !== state.session) return;
          state.stopMic = null;
          capture?.finish();
          if (capture && !correction) state.originalAudio = capture.blob;
          state.lastEngine = 'Browser';
          processWords(text, correction, true);
        },
        failed: (error) => {
          if (token !== state.session) return;
          state.stopMic = null;
          capture?.cancel();
          if (error === 'no-speech') {
            retryUnclear(correction);
            return;
          }
          if (state.providers.offline) {
            startListening(correction, true);
            return;
          }
          recover(ui('missingKey') + ' · ' + ui('keylessInput'), correction);
        },
      });
      state.stopMic = (cancel) => {
        if (cancel) capture?.cancel();
        else capture?.finish();
        stopRecognition(cancel);
      };
      return;
    }
    if (!cloud && !state.providers.offline && navigator.onLine) {
      recover(ui('missingKey') + ' · ' + ui('keylessInput'), correction);
      return;
    }
    let previewQueue = Promise.resolve(),
      provisional = '';
    function preview(chunk, snapshot) {
      previewQueue = previewQueue
        .then(async () => {
          if (token !== state.session || state.stage !== 'listen') return;
          const part = await api(speechPath(state.dictation, false), {
            method: 'POST',
            body: chunk,
          });
          provisional += ' ' + part.text;
          urgentSegment(provisional, part.engine, snapshot);
          if (token === state.session && $('liveWords'))
            $('liveWords').textContent = provisional.trim();
        })
        .catch(() => {});
    }
    const stop = await record(
      (rms, seconds) => showLevel(token, rms, seconds),
      (blob, hasSpeech) => {
        if (token !== state.session) return;
        state.stopMic = null;
        if (!hasSpeech) {
          state.voiceMode = false;
          recover(ui('noClearSpeechDetectedMoveCloserAndTryAgain'), correction);
          return;
        }
        handleAudio(blob, correction, token);
      },
      { preview: cloud ? preview : null },
    );
    if (token === state.session) state.stopMic = stop;
    else stop(true);
  } catch {
    if (token === state.session)
      recover(ui('microphoneUnavailableAllowMicrophoneAccessOnLocalhostOrHttps'), correction);
  }
}
function retryUnclear(correction) {
  const token = state.session;
  recover(ui('retryClear'), correction);
  speak(ui('retryClear'), state.dictation, () => {
    if (token === state.session) startListening(correction);
  });
}
function recover(msg, correction) {
  state.voiceMode = false;
  sheet(
    ui('voiceInput'),
    '<p class="notice">' +
      escape(msg) +
      '</p><div class="actions">' +
      action(correction ? 'correct' : 'listen', ui('tryMicrophoneAgain'), 'mic', 'primary') +
      action(correction ? 'editCorrection' : 'type', ui('useTranscript'), 'book') +
      (correction
        ? action('backReview', ui('reviewFields'))
        : action('example', ui('trySample'), 'play')) +
      '</div>',
    'recover',
  );
}
async function handleAudio(blob, correction, token, useLocal = localOnly()) {
  const id = state.originAudio || newId();
  const clip = {
    id,
    at: new Date().toISOString(),
    blob,
    lang: state.dictation,
    correction,
    local: useLocal,
    base: correction ? structuredClone(state.draft) : null,
    original: correction ? await state.originalAudio : null,
  };
  state.activeRequest = true;
  state.originAudio = id;
  try {
    await put(idkey('audio', id), clip);
    if (token !== state.session) return;
    busy(
      ui('transcribingVisit'),
      clip.local || !state.providers.sarvam
        ? ui('processingLocallyOnFirstUseTheServerDownloadsThe')
        : ui('readingTheRecordingOnTheAppServer'),
    );
    if (!navigator.onLine) throw Error('offline');
    const { text, detected, engine } = await api(speechPath(state.dictation, clip.local), {
      method: 'POST',
      body: blob,
    });
    if (!correction) state.originalAudio = blob;
    state.lastEngine = engine;
    await put(idkey('audio', id), { ...clip, text, engine });
    if (token !== state.session) return;
    if (
      detected &&
      choices.has(detected) &&
      languagePack(state.dictation).code !== detected &&
      !sessionStorage.getItem('saathi-asked-' + detected)
    ) {
      sessionStorage.setItem('saathi-asked-' + detected, '1');
      const prompt = ui('askSwitch', { language: languagePack(detected).name });

      sheet(
        escape(prompt),
        action('switchDetected', ui('confirm')) + action('keepDetected', ui('keepLanguage')),
        'languageSwitch',
      );
      const currentSession = state.session;
      const finish = (accept) => {
        if (currentSession !== state.session || state.stage !== 'languageSwitch') return;
        endMedia();
        if (accept) setLanguage(detected);
        processWords(text, correction, true);
      };
      document.querySelector('[data-act="switchDetected"]').onclick = () => finish(true);
      document.querySelector('[data-act="keepDetected"]').onclick = () => finish(false);
      speak(prompt, state.dictation, async () => {
        try {
          const answer = commandFor(await listenOnce(), state.dictation);
          if (answer === 'yes' || answer === 'no') finish(answer === 'yes');
        } catch {}
      });
      return;
    }
    const isLookup =
      !correction &&
      /(?:tomorrow|last visit|कल|पिछली|kal kiske)/iu.test(text) &&
      !/(?:next visit|अगली)/iu.test(text);
    await processWords(text, correction, true);
    if (isLookup && !['review', 'listen'].includes(state.stage)) await remove(idkey('audio', id));
  } catch (err) {
    state.voiceMode = false;
    if (token !== state.session) return;
    if (err.status === 422) {
      await put(idkey('audio', id), { ...clip, needsRetry: true });
      retryUnclear(correction);
      return;
    }
    if (await get(idkey('audio', id))) {
      sheet(
        ui('recordingKeptOnThisDevice'),
        '<p class="notice">' +
          (err.status === 422
            ? ui('speechWasUnclearListenToTheRecordingAndEnter')
            : ui('openSavedRecordingsToReviewItTranscriptionWillRetry')) +
          '</p>' +
          action('close', ui('backToRegister'), 'book', 'primary'),
        'queued',
      );
    } else recover(ui('deviceStorageIsUnavailableTryAgainOrUseTranscript'), correction);
  } finally {
    state.activeRequest = false;
    await loadRegister();
    render();
  }
}
async function playSample() {
  trackVoice();
  endMedia();
  const token = state.session;
  state.voiceMode = false;
  busy(ui('sampleHomeVisit'), ui('playingTheFictionalVisitBeforeTranscription'));
  const pack = languagePack(state.dictation),
    text = sampleVisit(pack);
  const useSample = () => {
    if (token !== state.session) return;
    state.lastEngine = '';
    processWords(text, false, true);
  };
  if (!pack.sarvamVoice) {
    useSample();
    return;
  }
  state.exampleAudio = new Audio('/samples/' + pack.code + '.wav');
  state.exampleAudio.onended = useSample;
  state.exampleAudio.onerror = useSample;
  try {
    await state.exampleAudio.play();
  } catch {
    useSample();
  }
}

async function resumeClip(id) {
  const clip = await get(idkey('audio', id));
  if (!clip) return;
  state.originAudio = id;
  state.draft = clip.base ? structuredClone(clip.base) : null;
  state.voiceMode = false;
  state.dictation = clip.lang;
  state.originalAudio = clip.correction ? clip.original : clip.blob;
  if (clip.text) {
    state.lastEngine = clip.engine;
    // Delayed clips always return to a human review screen before writing.
    if (clip.correction && state.draft) {
      Object.assign(state.draft, extract(clip.text, state.draft.symptoms, clip.lang));
      state.draft.heard += ' / ' + clip.text;
      review();
    } else {
      state.draft = newDraft();
      state.draft.engine = clip.engine;
      Object.assign(state.draft, extract(clip.text, [], clip.lang));
      state.draft.heard = clip.text;
      review();
    }
    return;
  }
  if (state.recordingUrl) URL.revokeObjectURL(state.recordingUrl);
  state.recordingUrl = URL.createObjectURL(clip.blob);
  sheet(
    ui('savedVoiceNote'),
    '<audio controls src="' +
      state.recordingUrl +
      '"></audio><div class="actions">' +
      action('retryAudio', ui('retryTranscription'), 'sync', 'primary') +
      action(clip.correction ? 'editCorrection' : 'type', ui('enterTranscript'), 'book') +
      action('discardClip', ui('discardRecording'), 'close', 'textbtn') +
      '</div>',
    'resume',
  );
}

export { startListening, playSample, resumeClip, handleAudio };
