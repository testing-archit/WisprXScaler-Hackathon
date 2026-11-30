import { earnings } from '../screens/earnings.mjs';
import { plannerIntent, weeklyCount } from '../planner.mjs';
import { workerVisits } from '../screens/home.mjs';
import { referral } from '../screens/referral.mjs';
import { referralCommand } from '../referrals.mjs';
import { emergencyCard } from '../screens/emergency.mjs';
import { highestSeverity } from '../rules.config.mjs';
import { extractType } from '../visit-types.mjs';
import { extraDisplay, extraLabel } from '../screens/visit-type.mjs';
import { fieldSentences, correctionField, fillAnswer } from './readback.mjs';
import { naturalConfirm } from './natural.mjs';
import { prefetchSpeech } from '../audio.mjs';
import { gather, review, guide, setup, newDraft, formIssue } from '../screens/visit.mjs';
import {
  state,
  summary,
  ui,
  toast,
  $,
  idkey,
  label,
  person,
  why,
  localOnly,
  dayText,
} from '../state.mjs';
import { translated } from '../i18n/catalog.mjs';
import { speak } from '../audio.mjs';
import { startListening } from './capture.mjs';
import { normalize, findPeople, extract } from '../extract.mjs';
import { commandFor } from './commands.mjs';
import { closeSheet, navigateTo, endMedia } from '../screens/frame.mjs';
import { readPlan, detail } from '../screens/detail.mjs';
import { evaluateVisit } from '../screening.mjs';
import { taskIntent, taskFor, openTasks, saidYes } from '../tasks.mjs';
import { briefingIntent } from '../briefing.mjs';
import { profileTarget, counselIntent } from '../profile-voice.mjs';
import { openCounsel } from '../screens/counsel.mjs';
import { startIntent } from '../interview.mjs';
import { askIntent } from '../ask.mjs';
import { openAsk } from '../screens/ask.mjs';
import { parseStock } from '../stock.mjs';
import { handleStockWords } from '../screens/stock.mjs';
import { parseFp } from '../fp.mjs';
import { cbacIntent, parseNcdEvent, parseMember } from '../cbac.mjs';
import { handleCbacWords } from '../screens/cbac.mjs';
import { handleFpWords } from '../screens/fp.mjs';
import { parseWeighing } from '../growth.mjs';
import { handleGrowthWords, allChildren } from '../screens/growth.mjs';
import { startInterview } from '../screens/interview.mjs';
import { openMother, readProfile } from '../screens/mother.mjs';
import { render } from '../screens/frame.mjs';
import { playBriefing } from '../screens/briefing.mjs';
import { alertIntent } from '../anm-alert.mjs';
import { openAlert, alertFor } from '../screens/anm-alert.mjs';
import { updateTask } from '../screens/care.mjs';
import { careText } from '../i18n/care.mjs';
import { listenOnce } from './one-shot.mjs';
import { validate } from '../register.mjs';
import { confirmLocal } from '../storage.mjs';
import { sync, api } from '../sync.mjs';

let spokenSnapshot = null;

function readDraft(listenAfter = false, selected = null) {
  gather();
  const token = state.session,
    draft = state.draft,
    code = state.dictation;
  spokenSnapshot = null;
  const snapshot = JSON.stringify(draft);
  const fields = fieldSentences(
    draft,
    code,
    {
      person: draft.person ? label(person(draft.person)) : '',
      symptoms: draft.symptoms.map(why).join(', '),
    },
    selected,
  );
  for (const [key, value] of Object.entries(draft.extra || {}))
    if (!selected || selected.includes('extra'))
      fields.push({ key, text: extraLabel(key) + ' ' + extraDisplay(key, value) });
  const missing =
    state.awaitingField ||
    (!draft.person
      ? 'person'
      : draft.systolic == null && !(state.skipFields || []).includes('bp')
        ? 'bp'
        : null);
  const implausible = validate(draft) || (draft.hb >= 25 ? 'hb' : null);
  let prompt = naturalConfirm(code) || translated(code, 'confirmPrompt');
  if (listenAfter && missing) {
    state.awaitingField = missing;
    prompt = fieldQuestion(missing);
  } else if (implausible && !['empty', 'person'].includes(implausible))
    prompt = translated(code, 'implausible');
  // Fetch every clip at once so the read-back plays without gaps between fields.
  prefetchSpeech([...fields.map((f) => f.text), prompt], code);
  function next(index) {
    if (token !== state.session || state.stage !== 'review') return;
    document
      .querySelectorAll('.reading-field')
      .forEach((el) => el.classList.remove('reading-field'));
    const entry = fields[index];
    if (entry) {
      const id = entry.key === 'bp' ? 'systolic' : entry.key;
      const controls =
        id === 'symptoms'
          ? document.querySelectorAll('[data-sign]:checked')
          : [
              document.getElementById('v-' + id) ||
                document.querySelector('[data-extra="' + CSS.escape(id) + '"]'),
            ];
      controls.forEach((control) => control?.closest('label')?.classList.add('reading-field'));
      speak(entry.text, code, () => next(index + 1));
    } else
      speak(prompt, code, () => {
        if (listenAfter && token === state.session && state.stage === 'review') {
          spokenSnapshot = snapshot;
          startListening(true);
        }
      });
  }
  next(0);
}
function fieldQuestion(key) {
  return key === 'person'
    ? ui('chooseTheRegisteredHousehold')
    : ui('askField', {
        field:
          key === 'bp'
            ? 'BP'
            : ui(
                {
                  hb: 'haemoglobinGDl',
                  weight: 'weightKg',
                  month: 'pregnancyMonth',
                  age: 'ageYears',
                }[key],
              ),
      });
}
async function processWords(words, correction = false, autoRead = true) {
  const text = normalize(words),
    command = commandFor(words, state.dictation);
  const referralStatus = referralCommand(words, state.dictation);
  if (!correction && referralStatus) {
    const people = findPeople(words);
    const visit =
      people.length === 1 &&
      state.visits.find((v) => v.person === people[0].id && highestSeverity(v));
    if (visit) {
      referral(visit, referralStatus, true);
      return;
    }
  }
  // "Kamla CBAC, umar paintalis…": an NCD checklist, named by its keyword.
  // "Rani ka balgam bhej diya", "Kamla ne BP ki dawa li": NCD follow-up. A
  // sentence with a BP reading stays a visit.
  const ncdEvent =
    !correction && parseNcdEvent(words) && !Object.keys(extract(words, [], state.dictation)).some((k) => ['systolic', 'month', 'hb'].includes(k));
  if (
    !correction &&
    !askIntent(words) &&
    (cbacIntent(words) || ncdEvent || parseMember(words)) &&
    (await handleCbacWords(words, state.page === 'mother' ? state.activeMother : null))
  )
    return;
  const question = !correction && askIntent(words);
  if (question) {
    openAsk(question);
    return;
  }
  // "Rekha ko 30 iron ki goli di": a stock entry, unless the sentence also
  // carries visit measurements, in which case it is a visit.
  if (
    !correction &&
    parseStock(words, state.dictation) &&
    !Object.keys(extract(words, [], state.dictation)).some((k) => !['person', 'iron', 'symptoms'].includes(k)) &&
    (await handleStockWords(words))
  )
    return;
  // "Golu ka wazan saade aath kilo": a child's weighing, when a child is named.
  if (
    !correction &&
    parseWeighing(words, allChildren().filter((c) => !c.newborn), state.dictation)?.child &&
    !Object.keys(extract(words, [], state.dictation)).some((k) => ['systolic', 'month', 'hb'].includes(k)) &&
    (await handleGrowthWords(words))
  )
    return;
  // "Rekha ne copper-T lagwaya": a family planning entry. A visit sentence
  // (measurements, or a Td injection) stays a visit.
  const fpParsed = !correction && parseFp(words);
  if (
    fpParsed &&
    (fpParsed.person || state.page === 'mother') &&
    !/\b(td|tt)\b|टीडी|टीटी/u.test(normalize(words)) &&
    !Object.keys(extract(words, [], state.dictation)).some((k) => !['person', 'iron', 'symptoms'].includes(k)) &&
    (await handleFpWords(words, state.page === 'mother' ? state.activeMother : null))
  )
    return;
  if (!correction && startIntent(words)) {
    endMedia();
    state.draft = null;
    void startInterview();
    return;
  }
  const advice = !correction && counselIntent(words);
  if (advice) {
    const who =
      advice.person ||
      (state.page === 'mother' && state.activeMother) ||
      state.visits.find((v) => v.id === state.activeVisit)?.person ||
      workerVisits().sort((a, b) => b.at.localeCompare(a.at))[0]?.person;
    if (who) {
      await openCounsel(who, true);
      return;
    }
  }
  const profile = !correction && profileTarget(words);
  if (typeof profile === 'string') {
    closeSheet();
    openMother(profile);
    render();
    window.scrollTo(0, 0);
    readProfile();
    return;
  }
  if (!correction && alertIntent(words)) {
    openAlert(alertFor(words), true);
    return;
  }
  if (!correction && briefingIntent(words)) {
    // Close the listening sheet first, or "Transcribing" stays over the home screen.
    closeSheet();
    playBriefing();
    return;
  }
  if (!correction) {
    const intent = taskIntent(words);
    if (intent === 'list') {
      closeSheet();
      speakTasks();
      return;
    }
    // "ho gaya" can also occur inside a visit description, so a phrase that
    // carries measurements or signs (anything beyond a name) is still a visit.
    if (
      intent === 'done' &&
      openTasks(workerVisits()).length &&
      !Object.keys(extract(words, [], state.dictation)).some((k) => k !== 'person')
    ) {
      completeByVoice(words);
      return;
    }
  }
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
  if (correction && state.awaitingField && ['yes', 'skip'].includes(command)) {
    if (command === 'skip' && state.awaitingField === 'bp') {
      (state.skipFields ??= []).push('bp');
      state.awaitingField = null;
    }
    review();
    readDraft(state.voiceMode, []);
    return;
  }
  if (correction && command === 'yes') {
    if (spokenSnapshot !== JSON.stringify(state.draft) || !state.voiceMode) {
      review();
      readDraft(state.voiceMode);
      return;
    }
    spokenSnapshot = null;
    await saveVisit();
    return;
  }
  spokenSnapshot = null;
  if (correction && command === 'repeat') {
    review(true);
    return;
  }
  if (
    !correction &&
    (text === normalize(ui('earningsQuery')) ||
      /mahine ki kamai|महीने की कमाई|earn.*this month/u.test(text))
  ) {
    earnings();
    return;
  }
  const intent = !correction && plannerIntent(words, state.dictation, findPeople(words));
  if (intent === 'week') {
    navigateTo('home');
    const msg = ui('weekCount', { count: weeklyCount(workerVisits()) });
    toast(msg);
    speak(msg, state.dictation);
    return;
  }
  if (intent === 'today' || intent === 'tomorrow') {
    state.dateFilter = intent;
    navigateTo('follow');
    readPlan();
    return;
  }
  if (intent === 'last') {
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
  const extended = extractType(words, state.dictation, state.draft.type);
  if (!correction || extended.type !== state.draft.type || Object.keys(extended.extra).length) {
    changes.type = extended.type;
    changes.extra = {
      ...(state.draft.type === extended.type ? state.draft.extra : {}),
      ...extended.extra,
    };
  }
  if (extended.type === 'pnc' && extended.extra.babyWeight != null) delete changes.weight;
  if (correction && state.awaitingField && !Object.keys(changes).length)
    Object.assign(changes, fillAnswer(state.awaitingField, words, state.dictation));
  if (
    highestSeverity({ ...state.draft, ...changes }) !== 'urgent' &&
    !correction &&
    state.providers.gemini &&
    !localOnly() &&
    navigator.onLine
  ) {
    const token = state.session,
      current = state.draft;
    try {
      const spans = await api('suggest?lang=' + state.dictation, { method: 'POST', body: words });
      if (token !== state.session || current !== state.draft) return;
      for (const [key, span] of Object.entries(spans))
        if (changes[key] == null) changes[key] = span.value;
    } catch {
      /* The deterministic draft remains available. */
    }
    if (token !== state.session || current !== state.draft) return;
  }
  if (correction && !Object.keys(changes).length) {
    state.awaitingField = correctionField(words, state.dictation) || state.awaitingField;
    if (state.awaitingField) {
      review();
      readDraft(state.voiceMode, []);
      return;
    }
  }
  if (Object.keys(changes).length) state.awaitingField = null;
  if (correction && !Object.keys(changes).length) {
    state.message = ui('noFieldChangeRecognisedSpeakTheFieldAndValue');
    state.voiceMode = false;
  } else
    state.message = Object.keys(changes).length
      ? ''
      : ui('checkTheTranscriptAndFillTheFieldsYouHeard');
  Object.assign(state.draft, changes);
  const household = person(state.draft.person);
  if (household && !correction) {
    if (state.draft.age == null && household.age != null) state.draft.age = household.age;
    for (const history of ['caesarean', 'stillbirth'])
      if (household[history] && !state.draft.symptoms.includes(history))
        state.draft.symptoms.push(history);
  }
  state.draft.heard = correction ? (state.draft.heard + ' / ' + words).slice(-3500) : words;
  if (emergencyCard(state.draft, () => review(autoRead))) return;
  review();
  if (autoRead)
    readDraft(
      state.voiceMode,
      correction
        ? Object.keys(changes).map((key) => (['systolic', 'diastolic'].includes(key) ? 'bp' : key))
        : null,
    );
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
      {
        ...values,
        originalAudio: await state.originalAudio,
        transcript: heard,
        language: state.dictation,
        confirmed: true,
        evaluation: evaluateVisit(values),
      },
      state.originAudio ? idkey('audio', state.originAudio) : null,
    );
    const id = state.draft.id;
    state.originAudio = null;
    state.draft = null;
    closeSheet();
    await sync();
    const pending = !state.cached.some((v) => v.id === id);
    const msg = pending
      ? ui('visitConfirmedOnDeviceItWillSyncWhenConnected')
      : ui('visitConfirmedAndSynced');
    if (state.touring) {
      state.touring = false;
      navigateTo('supervisor');
      toast(ui('demoFinish'));
    } else {
      if (state.visits.some((v) => v.id === id)) detail(id);
      toast(msg);
    }
    speak(msg, state.language);
  } catch {
    state.message = ui('deviceStorageCouldNotSaveThisVisitKeepIt');
    if (state.draft) review();
  } finally {
    state.saving = false;
  }
}

export { readDraft, processWords, saveVisit };

const said = (key) => careText(state.dictation, key);
const taskLine = (v) =>
  label(person(v.person)) + '. ' + v.followUp.action + '. ' + said('due') + ' ' + dayText(v.followUp.due);
function speakTasks() {
  const open = openTasks(workerVisits());
  const text = open.length
    ? said('taskListIntro') + ' ' + open.length + '. ' + open.map(taskLine).join('. ')
    : said('noOpenTask');
  toast(open.length ? said('taskListIntro') + ' ' + open.length : said('noOpenTask'));
  speak(text, state.dictation);
}
function completeByVoice(words) {
  const { visit, choices } = taskFor(words, workerVisits());
  if (!visit) {
    const text = choices.length
      ? said('whichTask') + ' ' + choices.map((v) => label(person(v.person))).join(', ')
      : said('noOpenTask');
    toast(text);
    speak(text, state.dictation);
    return;
  }
  detail(visit.id);
  const token = state.session;
  speak(taskLine(visit) + '. ' + said('confirmDone'), state.dictation, async () => {
    if (token !== state.session) return;
    let answer;
    try {
      answer = await listenOnce();
    } catch {
      // Recognition needs a connection; the button on the open task still works.
      toast(said('tapToFinish'));
      speak(said('tapToFinish'), state.dictation);
      return;
    }
    try {
      if (state.activeVisit !== visit.id || token !== state.session) return;
      if (!saidYes(answer, state.dictation)) {
        toast(said('notChanged'));
        speak(said('notChanged'), state.dictation);
        return;
      }
      await updateTask(true);
      if (state.stage === 'detail') detail(visit.id);
      toast(said('completed'));
      speak(said('completed'), state.dictation);
    } catch {
      toast(ui('actionCouldNotFinishCheckTheConnectionAndRetry'));
    }
  });
}

