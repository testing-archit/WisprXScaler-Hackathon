import { anmIntent, queue, ackTarget, queueText } from '../anm-voice.mjs';
import { careText } from '../i18n/care.mjs';
import { findFlags, ruleLabel } from '../rules.config.mjs';
import { state, label, person, idkey, toast, ui, $ } from '../state.mjs';
import { speak } from '../audio.mjs';
import { listenOnce } from '../voice/one-shot.mjs';
import { saidYes } from '../tasks.mjs';
import { put } from '../storage.mjs';
import { sync } from '../sync.mjs';
import { recordedBy } from './home.mjs';
import { detail } from './detail.mjs';

const ct = (key) => careText(state.language, key);
const say = (text) =>
  new Promise((done) => {
    if ($('anmVoiceStatus')) $('anmVoiceStatus').textContent = text;
    toast(text);
    speak(text, state.language, done);
  });

export function describe(v) {
  const p = person(v.person);
  return (
    label(p) +
    ', ' +
    p.village +
    ', ' +
    findFlags(v)
      .map((r) => ruleLabel(r.id, state.language) || ruleLabel(r.id, 'en'))
      .join(', ') +
    ', ' +
    ct('ashaLabel') +
    ' ' +
    recordedBy(v)
  );
}

export async function askQueue() {
  if ($('anmVoiceStatus')) $('anmVoiceStatus').textContent = ct('anmListening');
  await answerQueue(await listenOnce());
}

export async function answerQueue(words) {
  const kind = anmIntent(words);
  if (kind === 'urgent' || kind === 'count') {
    await say(queueText(kind, queue(state.visits), { lang: state.language, describe }));
    return;
  }
  if (kind !== 'ack') {
    await say(ct('anmUnknown') + ' ' + ct('anmHint'));
    return;
  }
  const { visit, reason, choices } = ackTarget(words, state.visits);
  if (!visit) {
    const text =
      reason === 'ambiguous'
        ? ct('anmAmbiguous') + ' ' + choices.map((v) => label(person(v.person)) + ', ' + person(v.person).village).join('; ')
        : ct(reason === 'noName' ? 'anmNoName' : 'anmNothingOpen');
    await say(text);
    return;
  }
  detail(visit.id);
  const token = state.session;
  await new Promise((done) => speak(describe(visit) + '. ' + ct('anmConfirmAck'), state.language, done));
  if (token !== state.session || state.activeVisit !== visit.id) return;
  let answer;
  try {
    answer = await listenOnce();
  } catch {
    toast(ct('anmTapAck'));
    return;
  }
  if (token !== state.session || state.activeVisit !== visit.id) return;
  if (!saidYes(answer, state.language)) {
    await say(ct('anmNotDone'));
    return;
  }
  // The same device queue as the Mark reviewed button, so it also works offline.
  await put(idkey('review', visit.id), visit.id);
  await sync();
  if (state.stage === 'detail') detail(visit.id);
  toast(ui('reviewRecorded'));
  speak(ui('reviewRecorded'), state.language);
}
