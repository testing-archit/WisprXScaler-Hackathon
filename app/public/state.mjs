import { ruleLabel } from './rules.config.mjs';
import { careText, careSigns } from './i18n/care.mjs';
import { newId } from './identity.mjs';
import { households, reasons } from './register.mjs';
import { choices, translated, languagePack, formatText } from './i18n/catalog.mjs';
import { render } from './screens/frame.mjs';
import { chooseLanguage } from './screens/language.mjs';
import { icon } from './icons.mjs';

const state = { worker: localStorage.getItem('saathi-worker') || 'Sunita Kumari' };
const $ = (id) => document.getElementById(id);
const escape = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const person = (id) => households.find((p) => p.id === id);
const fragment = new URLSearchParams(location.hash.slice(1));
const shared = fragment.get('register');
const space =
  shared && /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(shared)
    ? shared
    : localStorage.getItem('saathi-space') || newId();
localStorage.setItem('saathi-space', space);
state.page = shared ? 'supervisor' : 'home';
if (shared) history.replaceState(null, '', location.pathname);
const preference = () =>
  state.page === 'supervisor' ? 'saathi-supervisor-language' : 'saathi-language';
const deviceLanguage = navigator.language.split('-')[0];
state.language =
  localStorage.getItem(preference()) ||
  (choices.has(deviceLanguage) && deviceLanguage !== 'en' ? deviceLanguage : 'hi');
state.dictation = state.language;
const ui = (key, values) => translated(state.language, key, values);
const label = (p) => (state.language === 'en' ? p.name : p.native || p.hi || p.name);
const locale = () => languagePack(state.language).browserCode;
function setLanguage(code) {
  state.language = code;
  state.dictation = code;
  localStorage.setItem(preference(), code);
  render();
}
function openLanguagePicker(options) {
  chooseLanguage(state.language, setLanguage, options);
}
const idkey = (type, id = '') => space + '/' + type + '/' + id;
state.visits = [];
state.confirmed = [];
state.recordings = [];
state.cached = [];
state.connected = false;
state.syncing = false;
state.stage = '';
state.session = 0;
state.stopMic = null;
state.exampleAudio = null;
state.draft = null;
state.originAudio = null;
state.voiceMode = false;
state.listFilter = '';
state.search = '';
state.reviewFilter = 'open';
state.dateFilter = 'today';
state.reasonFilter = '';
state.message = '';
state.activeVisit = '';
state.activeRequest = false;
state.toastTimer = null;
state.providers = { sarvam: false, gemini: false };
state.suggestions = {};
const localOnly = () => localStorage.getItem('saathi-local') === '1';
const speechPath = (lang, local) => 'speech?lang=' + lang + '&local=' + (local ? '1' : '0');
const navPages = [
  ['home', 'home', 'myDay'],
  ['visits', 'book', 'visitRegister'],
  ['follow', 'cal', 'followUps'],
  ['supervisor', 'team', 'supervisor'],
];
const translations = {
  age: 'ageForAnmReview',
  bp: 'raisedBloodPressure',
  severeHb: 'haemoglobinBelow7',
  lowHb: 'haemoglobinBelow11',
  swelling: 'swelling',
  bleeding: 'bleeding',
  headache: 'severeHeadache',
  vision: 'blurredVision',
  movement: 'reducedFetalMovement',
  seizures: 'convulsions',
  caesarean: 'previousCSection',
  stillbirth: 'previousStillbirth',
};
const why = (key) =>
  (careSigns.includes(key) && careText(state.language, key)) ||
  ruleLabel(key, state.language) ||
  languagePack(state.language).symptoms[key]?.split('|')[0] ||
  key;
const dayText = (iso) =>
  new Date(iso + 'T12:00:00').toLocaleDateString(locale(), { day: 'numeric', month: 'short' });
const when = (iso) =>
  new Date(iso).toLocaleDateString(locale(), { day: 'numeric', month: 'short' }) +
  ' · ' +
  new Date(iso).toLocaleTimeString(locale(), { hour: 'numeric', minute: '2-digit' });
const summary = (v, lang = state.language) => {
  const pack = languagePack(lang),
    sentences = [];
  if (v.person) sentences.push(label(person(v.person)));
  for (const key of ['age', 'month', 'bp', 'hb', 'weight', 'next']) {
    if (key === 'bp' ? v.systolic != null && v.diastolic != null : v[key] != null && v[key] !== '')
      sentences.push(formatText(pack.readback[key], v));
  }
  for (const key of v.symptoms || [])
    sentences.push(careSigns.includes(key) ? careText(lang, key) : translated(lang, translations[key]) || pack.symptoms[key]?.split('|')[0]);
  if (typeof v.iron === 'boolean')
    sentences.push(translated(lang, v.iron ? 'takingIron' : 'noIron'));
  return sentences.filter(Boolean).join('. ') + '.';
};
const mark = '<span class="brandmark">' + icon('leaf') + '</span>';
const action = (act, text, ic = '', cls = 'secondary') =>
  '<button type="button" class="' +
  cls +
  '" data-act="' +
  act +
  '">' +
  (ic ? icon(ic) : '') +
  text +
  '</button>';
const tag = (v) =>
  v.pending
    ? '<span class="tag gray">' + ui('onDevice') + '</span>'
    : reasons(v).length
      ? '<span class="tag flag">' + (v.reviewed ? ui('reviewed') : ui('forReview')) + '</span>'
      : '<span class="tag">' + ui('recorded') + '</span>';
function toast(text) {
  $('toast').textContent = text;
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => ($('toast').textContent = ''), 4800);
}
state.retrying = false;
state.saving = false;
state.recordingUrl = '';

export {
  space,
  state,
  idkey,
  toast,
  ui,
  speechPath,
  person,
  escape,
  why,
  when,
  label,
  dayText,
  tag,
  locale,
  action,
  translations,
  $,
  mark,
  navPages,
  preference,
  openLanguagePicker,
  localOnly,
  summary,
  setLanguage,
};
