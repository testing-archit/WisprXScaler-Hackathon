import { typeControls, readTypeControls, scheduleHtml } from './visit-type.mjs';
import { newId } from '../identity.mjs';
import { ct, screeningCard } from './care.mjs';
import { endMedia, sheet } from './frame.mjs';
import { state, ui, localOnly, action, $, escape, label, why } from '../state.mjs';
import { choices } from '../i18n/catalog.mjs';
import { option } from './home.mjs';
import { reasons, households, signs } from '../register.mjs';
import { readDraft } from '../voice/flow.mjs';
import { icon } from '../icons.mjs';

function setup(sample = false) {
  endMedia();
  state.awaitingField = null;
  state.skipFields = [];
  state.draft = null;
  state.lastEngine = '';
  state.originAudio = null;
  state.originalAudio = null;
  state.skipFields = [];
  state.awaitingField = null;
  state.message = '';
  state.voiceMode = false;
  sheet(
    sample ? ui('tryARecordedVisit') : ui('recordAHomeVisit'),
    '<p class="sub">' +
      (sample ? ct('fixtureHelp') : ui('speakARegisteredNamePregnancyMonthBpAndAny')) +
      '</p><p class="notice">' +
      ui('practiceHousehold') +
      (sample ? ' · Sunita Devi / सुनीता देवी' : ' · Rekha Devi / रेखा देवी') +
      '</p><label class="field">' +
      ui('spokenLanguage') +
      '<select id="voiceLang">' +
      [...choices].map(([code, pack]) => option(code, pack.name, state.dictation)).join('') +
      '</select></label>' +
      (state.providers.sarvam
        ? '<label class="field">' +
          ui('speechEngine') +
          '<select id="engine">' +
          option(
            'cloud',
            ui('sarvamSendsDemoAudioAndReadbackText'),
            localOnly() ? 'local' : 'cloud',
          ) +
          option('local', ui('localSpeech'), localOnly() ? 'local' : 'cloud') +
          '</select></label>'
        : '') +
      '<div class="actions">' +
      (sample ? action('fixture', ct('fixture'), 'book', 'primary') : '') +
      action(
        sample ? 'playSample' : 'listen',
        sample ? ui('samplePlayback') : ui('turnOnMicrophone'),
        sample ? 'play' : 'mic',
        sample ? 'secondary' : 'primary',
      ) +
      (!state.providers.sarvam
        ? '<p class="sub">' + ui('missingKey') + ' · ' + ui('keylessInput') + '</p>'
        : '') +
      (!sample ? action('type', ui('enterTranscript'), 'book') : '') +
      '</div>',
    'setup',
  );
}
function trackVoice() {
  if ($('engine')) localStorage.setItem('saathi-local', $('engine').value === 'local' ? '1' : '0');
  state.dictation = $('voiceLang')?.value || state.dictation;
  localStorage.setItem('saathi-voice', state.dictation);
}
function typed(correction = false) {
  endMedia();
  state.voiceMode = false;
  sheet(
    correction ? ui('correctByTranscript') : ui('enterVisitTranscript'),
    '<p class="sub">' +
      ui('useDeviceDictationWisprFlowOrTypeWhatWas') +
      '</p><textarea id="words" class="draftbox" aria-label="' +
      escape(ui('visitTranscript')) +
      '"></textarea><div class="actions">' +
      action(correction ? 'applyText' : 'parseText', ui('checkFields'), 'check', 'primary') +
      '</div>',
    'typed',
  );
  $('words').focus();
}
// Set when recording starts from a mother's profile; used once.
function takePrefill() {
  const id = state.prefillPerson || '';
  state.prefillPerson = null;
  return id;
}
function newDraft() {
  return {
    id: newId(),
    worker: state.worker,
    at: new Date().toISOString(),
    person: takePrefill(),
    month: null,
    systolic: null,
    diastolic: null,
    hb: null,
    weight: null,
    iron: null,
    symptoms: [],
    next: '',
    heard: '',
  };
}
function guide() {
  sheet(
    ui('voiceGuide'),
    '<p class="sub">' +
      ui('helpExample') +
      '</p><blockquote>' +
      escape(
        [
          ui('sampleText'),
          ui('tomorrowQuery'),
          ui('lastQuery', { name: 'Rekha' }),
          ui('weekQuery'),
        ].join(' · '),
      ) +
      '</blockquote><p class="notice">' +
      ui('afterReadbackSayConfirmOrHaanToSaveSay') +
      '</p><p class="sub">' +
      ui('keylessInput') +
      '</p>',
    'help',
  );
}
function formIssue(code) {
  const labels = {
    person: ui('chooseTheRegisteredHousehold'),
    empty: ui('addAtLeastOneObservedDetail'),
    systolic: ui('checkBothBpValuesAndTheirOrder'),
    diastolic: ui('checkTheLowerBpValue'),
    month: ui('checkThePregnancyMonth110'),
    hb: ui('checkTheHaemoglobinMeasurement'),
    weight: ui('checkTheWeightInKilograms'),
    next: ui('chooseAValidFollowUpDate'),
  };
  return labels[code] || ui('checkTheRecordedDetails');
}
const uiField = () => ({
  age: ui('ageYears'),
  month: ui('pregnancyMonth'),
  systolic: ui('bpUpperMmhg'),
  diastolic: ui('bpLowerMmhg'),
  hb: ui('haemoglobinGDl'),
  weight: ui('weightKg'),
  next: ui('nextVisit'),
});
function review(autoplay = false) {
  const labels = uiField(),
    warnings = reasons(state.draft);
  const values = Object.entries(labels)
    .map(
      ([k, l]) =>
        '<label>' +
        l +
        '<input id="v-' +
        k +
        '" type="' +
        (k === 'next' ? 'date' : 'number') +
        '" step="' +
        (['weight', 'hb'].includes(k) ? '0.1' : '1') +
        '" value="' +
        escape(state.draft[k]) +
        '" placeholder="—"></label>',
    )
    .join('');
  sheet(
    ui('checkTheVisit'),
    (state.touring ? '<p class="notice">' + ui('tourCorrection') + '</p>' : '') +
      (state.draft.engine
        ? '<small>' +
          (state.draft.engine === 'Practice transcript'
            ? ct('fixtureSource')
            : escape(state.draft.engine)) +
          '</small>'
        : '') +
      (state.draft.heard
        ? '<blockquote class="transcript">' + escape(state.draft.heard) + '</blockquote>'
        : '') +
      '<div class="fieldgrid"><label class="wide">' +
      ui('registeredHousehold') +
      '<select id="v-person">' +
      option('', ui('chooseAHousehold'), state.draft.person) +
      households
        .filter((p) => !p.legacy || p.id === state.draft.person)
        .map((p) => option(p.id, label(p) + ' · ' + p.village, state.draft.person))
        .join('') +
      '</select></label>' +
      values +
      typeControls(state.draft) +
      scheduleHtml(state.draft) +
      '<label>' +
      ui('ironTablets') +
      '<select id="v-iron">' +
      option('', ui('unstated'), state.draft.iron == null ? '' : String(state.draft.iron)) +
      option('true', ui('taking'), String(state.draft.iron)) +
      option('false', ui('notTaking'), String(state.draft.iron)) +
      '</select></label></div>' +
      '<div class="checks">' +
      Object.entries(signs)
        .map(
          ([k, v]) =>
            '<label><input type="checkbox" data-sign="' +
            k +
            '" ' +
            (state.draft.symptoms.includes(k) ? 'checked' : '') +
            '>' +
            why(k) +
            '</label>',
        )
        .join('') +
      '</div>' +
      '<div id="flags">' +
      screeningCard(state.draft, false) + flagsHtml(warnings) +
      '</div><p class="error" id="problem" role="alert">' +
      escape(state.message) +
      '</p><div class="actions">' +
      action('save', ui('confirmVisit'), 'check', 'primary') +
      action('correct', ui('speakACorrection'), 'mic') +
      action('read', ui('readBack'), 'sound', 'textbtn') +
      (state.providers.gemini && state.draft.heard && !localOnly()
        ? action('suggest', ui('checkMissedFieldsWithGemini'), 'book', 'textbtn')
        : '') +
      '</div>',
    'review',
  );
  if (autoplay) readDraft(state.voiceMode);
}
function flagsHtml(flags) {
  return flags.length
    ? '<div class="notice warn">' +
        icon('flag') +
        ' ' +
        ui('forAnmReview') +
        ' · ' +
        flags.map(why).join(' · ') +
        '</div>'
    : '';
}
function gather() {
  if (state.stage !== 'review') return;
  for (const k of Object.keys(uiField())) {
    const value = $('v-' + k).value;
    state.draft[k] = k === 'next' ? value : value === '' ? null : Number(value);
  }
  readTypeControls(state.draft);
  state.draft.person = $('v-person').value;
  const iron = $('v-iron').value;
  state.draft.iron = iron === '' ? null : iron === 'true';
  state.draft.symptoms = [...document.querySelectorAll('[data-sign]:checked')].map(
    (el) => el.dataset.sign,
  );
}

export { gather, review, guide, setup, newDraft, formIssue, trackVoice, uiField, flagsHtml, typed };
