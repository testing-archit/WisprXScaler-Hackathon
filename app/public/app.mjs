import {
  households,
  workers,
  signs,
  reasons,
  validate,
  dateKey,
  offsetDate,
  latestByPerson,
} from './register.mjs';
import { extract, findPeople, normalize } from './extract.mjs';
import { get, put, remove, items, confirmLocal } from './storage.mjs';
import { record, speak, stopReading } from './audio.mjs';
import { icon } from './icons.mjs';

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
    : localStorage.getItem('saathi-space') || crypto.randomUUID();
localStorage.setItem('saathi-space', space);
let page = shared ? 'supervisor' : 'home';
if (shared) history.replaceState(null, '', location.pathname);
let language = localStorage.getItem('saathi-language') || 'en';
let dictation = localStorage.getItem('saathi-voice') || language;
const t = (en, hi) => (language === 'hi' ? hi : en);
const label = (p) => (language === 'hi' ? p.hi : p.name);
const locale = () => (language === 'hi' ? 'hi-IN' : 'en-IN');
const idkey = (type, id = '') => space + '/' + type + '/' + id;
let visits = [],
  confirmed = [],
  recordings = [],
  cached = [],
  connected = false,
  syncing = false,
  stage = '',
  session = 0,
  stopMic,
  exampleAudio,
  draft,
  originAudio,
  voiceMode = false;
let listFilter = '',
  search = '',
  reviewFilter = 'open',
  dateFilter = 'today',
  reasonFilter = '',
  message = '',
  activeVisit = '';
let activeRequest = false,
  toastTimer;
let providers = { sarvam: false, gemini: false },
  suggestions = {};
const localOnly = () => localStorage.getItem('saathi-local') === '1';
const speechPath = (lang, local) => 'speech?lang=' + lang + '&local=' + (local ? '1' : '0');
const navPages = [
  ['home', 'home', 'My day', 'मेरा दिन'],
  ['visits', 'book', 'Visit register', 'विज़िट रजिस्टर'],
  ['follow', 'cal', 'Follow-ups', 'अगली मुलाकातें'],
  ['supervisor', 'team', 'Supervisor', 'पर्यवेक्षक'],
];
const translations = {
  age: ['Age for ANM review', 'उम्र की समीक्षा'],
  bp: ['Raised blood pressure', 'उच्च रक्तचाप'],
  severeHb: ['Haemoglobin below 7', 'हीमोग्लोबिन 7 से कम'],
  lowHb: ['Haemoglobin below 11', 'हीमोग्लोबिन 11 से कम'],
  ...signs,
};
const why = (key) => t(...translations[key]);
const dayText = (iso) =>
  new Date(iso + 'T12:00:00').toLocaleDateString(locale(), { day: 'numeric', month: 'short' });
const when = (iso) =>
  new Date(iso).toLocaleDateString(locale(), { day: 'numeric', month: 'short' }) +
  ' · ' +
  new Date(iso).toLocaleTimeString(locale(), { hour: 'numeric', minute: '2-digit' });
const summary = (v, lang = language) => {
  const say = (a, b) => (lang === 'hi' ? b : a),
    p = person(v.person);
  return (
    [
      p ? say(p.name, p.hi) : '',
      v.age ? say('Age ', 'उम्र ') + v.age : '',
      v.month ? say('Month ' + v.month, 'महीना ' + v.month) : '',
      v.systolic
        ? say('Blood pressure ', 'बी पी ') + v.systolic + say(' over ', ' बाय ') + v.diastolic
        : '',
      v.hb ? say('Haemoglobin ', 'हीमोग्लोबिन ') + v.hb : '',
      v.weight ? say('Weight ', 'वज़न ') + v.weight + say(' kilos', ' किलो') : '',
      ...(v.symptoms || []).map((s) => say(...signs[s])),
      typeof v.iron === 'boolean'
        ? v.iron
          ? say('Taking iron tablets', 'आयरन ले रही हैं')
          : say('Not taking iron tablets', 'आयरन नहीं ले रही हैं')
        : '',
      v.next ? say('Follow-up ', 'अगली मुलाकात ') + dayText(v.next) : '',
    ]
      .filter(Boolean)
      .join('. ') + '.'
  );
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
    ? '<span class="tag gray">' + t('On device', 'फ़ोन पर') + '</span>'
    : reasons(v).length
      ? '<span class="tag flag">' +
        (v.reviewed ? t('Reviewed', 'देख लिया') : t('For review', 'समीक्षा हेतु')) +
        '</span>'
      : '<span class="tag">' + t('Recorded', 'दर्ज') + '</span>';
function toast(text) {
  $('toast').textContent = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($('toast').textContent = ''), 4800);
}
async function api(path, options = {}) {
  const res = await fetch('/api/' + path, {
    ...options,
    headers: { 'X-Register': space, ...options.headers },
    signal: AbortSignal.timeout(
      path.startsWith('speech') ? 350000 : path === 'suggest' ? 14000 : 7500,
    ),
  });
  if (!res.ok) {
    const err = new Error((await res.json()).error);
    err.status = res.status;
    throw err;
  }
  return res.json();
}
async function local() {
  [cached, confirmed, recordings] = await Promise.all([
    get(idkey('cache')),
    items(idkey('outbox')),
    items(idkey('audio')),
  ]);
  cached = cached || [];
  const map = new Map(cached.map((v) => [v.id, v]));
  for (const v of confirmed) if (!map.has(v.id)) map.set(v.id, { ...v, pending: true });
  visits = [...map.values()].sort((a, b) => b.at.localeCompare(a.at));
}
async function sync(force = false) {
  if (syncing) return;
  syncing = true;
  try {
    await local();
    if (navigator.onLine) {
      if (!connected) providers = await api('providers');
      for (const v of confirmed) await api('visits', { method: 'POST', body: JSON.stringify(v) });
      const remote = await api('visits');
      await put(idkey('cache'), remote);
      for (const v of confirmed)
        if (remote.some((r) => r.id === v.id)) await remove(idkey('outbox', v.id));
      connected = true;
    } else connected = false;
  } catch {
    connected = false;
  } finally {
    await local();
    syncing = false;
    render();
    if (force && connected) toast(t('Register is up to date', 'रजिस्टर अपडेट है'));
  }
  if (connected) void retryAudio();
}
let retrying = false;
async function retryAudio() {
  if (retrying || activeRequest) return;
  retrying = true;
  try {
    for (const clip of recordings) {
      if (clip.text || clip.needsRetry || clip.id === originAudio) continue;
      try {
        const { text } = await api(speechPath(clip.lang, clip.local), {
          method: 'POST',
          body: clip.blob,
        });
        await put(idkey('audio', clip.id), { ...clip, text });
      } catch (err) {
        await put(idkey('audio', clip.id), { ...clip, needsRetry: true });
      }
    }
  } finally {
    retrying = false;
    await local();
    render();
  }
}
const recordedBy = (v) => (v.id.startsWith('seed-') ? person(v.person).worker : workers[0]);
function workerVisits() {
  return visits.filter((v) => recordedBy(v) === workers[0]);
}
function due(period = 'today') {
  const day = offsetDate(period === 'tomorrow' ? 1 : 0);
  return latestByPerson(workerVisits())
    .filter((v) => v.next && (period === 'today' ? v.next <= day : v.next === day))
    .sort(
      (a, b) =>
        Number(!!reasons(b).length) - Number(!!reasons(a).length) || a.next.localeCompare(b.next),
    );
}
function avatar(p) {
  return (
    '<span class="avatar a' +
    (households.indexOf(p) % 4) +
    '">' +
    escape(
      p.name
        .split(' ')
        .map((w) => w[0])
        .join(''),
    ) +
    '</span>'
  );
}
function rows(list, kind = 'visit') {
  return list.length
    ? list
        .map((v) => {
          const p = person(v.person);
          const desc =
            kind === 'supervisor'
              ? reasons(v).map(why).join(' · ') +
                (language === 'hi' ? ' · ' : ' · ') +
                recordedBy(v) +
                ' · ' +
                p.village
              : kind === 'follow'
                ? (v.systolic ? 'BP ' + v.systolic + '/' + v.diastolic : '') + ' · ' + p.village
                : p.village + ' · ' + when(v.at);
          return (
            '<button class="visitrow" data-act="detail" data-id="' +
            v.id +
            '">' +
            avatar(p) +
            '<span class="grow"><strong>' +
            escape(label(p)) +
            '</strong><small>' +
            escape(desc) +
            '</small></span>' +
            (kind === 'follow' ? '<time>' + dayText(v.next) + '</time>' : tag(v)) +
            icon('chev') +
            '</button>'
          );
        })
        .join('')
    : '<p class="empty">' +
        t('No visits match this view.', 'इस सूची में कोई विज़िट नहीं है।') +
        '</p>';
}
function heading(title, subtitle = '', home = false) {
  return (
    '<div class="heading"><div>' +
    (home
      ? '<p class="date">' +
        icon('cal') +
        new Date().toLocaleDateString(locale(), {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
        }) +
        '</p>'
      : '') +
    '<h1>' +
    title +
    '</h1>' +
    (subtitle ? '<p class="sub">' + subtitle + '</p>' : '') +
    '</div></div>'
  );
}
function panel(title, body, link = '') {
  return (
    '<section class="panel"><div class="panel-head"><h2>' +
    title +
    '</h2>' +
    link +
    '</div>' +
    body +
    '</section>'
  );
}
function pendingPanel() {
  if (!recordings.length) return '';
  return panel(
    t('Saved recordings', 'सहेजी गई रिकॉर्डिंग'),
    recordings
      .map(
        (r) =>
          '<div class="visitrow"><span class="cardicon">' +
          icon('mic') +
          '</span><span class="grow"><strong>' +
          t('Voice note', 'वॉइस नोट') +
          '</strong><small>' +
          when(r.at) +
          ' · ' +
          (r.text
            ? t('Ready to check', 'जाँच के लिए तैयार')
            : r.needsRetry
              ? t('Needs another try', 'दोबारा कोशिश करें')
              : t('Waiting for transcription', 'प्रतिलिपि का इंतज़ार')) +
          '</small></span><button class="rowlink" data-act="resume" data-id="' +
          r.id +
          '">' +
          t('Open', 'खोलें') +
          '</button></div>',
      )
      .join(''),
  );
}
function home() {
  const mine = workerVisits(),
    today = mine.filter((v) => dateKey(new Date(v.at)) === dateKey()),
    flagged = mine.filter((v) => reasons(v).length && !v.reviewed);
  const wave = Array.from({ length: 86 }, (_, i) => {
    const amp = 0.28 + 0.72 * Math.pow(Math.sin(i * 0.061 + 0.45), 2);
    return (
      '<i style="height:' +
      Math.round(4 + amp * (20 + 110 * Math.abs(Math.sin(i * 1.07) * Math.cos(i * 0.19)))) +
      'px"></i>'
    );
  }).join('');
  const metrics = [
    [today.length, 'book', t('Visits today', 'आज की विज़िट')],
    [flagged.length, 'flag', t('Awaiting review', 'समीक्षा बाकी')],
    [due().length, 'cal', t('Follow-ups due', 'आज की मुलाकातें')],
  ];
  return (
    heading(
      t('Namaste, Sunita', 'नमस्ते, सुनीता'),
      t('Your home visits in Rampur, Bihar.', 'रामपुर, बिहार में आपकी गृह विज़िट।'),
      true,
    ) +
    '<section class="hero"><div class="hero-copy"><h2>' +
    t('Record a home visit', 'गृह विज़िट दर्ज करें') +
    '</h2><p>' +
    t(
      'Say the name and visit details. Listen back, correct anything, then confirm.',
      'नाम और विज़िट का विवरण बोलें। सुनें, सुधारें और पुष्टि करें।',
    ) +
    '</p><div class="hero-actions">' +
    action('record', t('Start recording', 'रिकॉर्ड करें'), 'mic', 'primary') +
    action('example', t('Try a sample', 'उदाहरण सुनें'), 'play', 'textbtn') +
    '</div></div><div class="soundprint" aria-hidden="true">' +
    wave +
    '</div></section>' +
    '<div class="metrics">' +
    metrics
      .map(
        ([n, ic, l]) =>
          '<div class="metric"><span class="metric-icon">' +
          icon(ic) +
          '</span><span><strong>' +
          n +
          '</strong><small>' +
          l +
          '</small></span></div>',
      )
      .join('') +
    '</div>' +
    pendingPanel() +
    '<div class="columns">' +
    panel(
      t('Recent visits', 'हाल की विज़िट'),
      rows(mine.slice(0, 4)),
      action('visits', t('View all', 'सभी देखें'), 'arrow', 'rowlink'),
    ) +
    '<div class="rightpanel">' +
    panel(
      t('Next follow-ups', 'अगली मुलाकातें'),
      '<p class="date">' +
        icon('pin') +
        t('Rampur households', 'रामपुर के परिवार') +
        '</p>' +
        rows(due().slice(0, 3), 'follow') +
        action('follow', t('Open follow-ups', 'सूची खोलें'), 'arrow', 'rowlink'),
    ) +
    '</div></div>'
  );
}
const option = (value, text, selected) =>
  '<option value="' +
  escape(value) +
  '"' +
  (selected === value ? ' selected' : '') +
  '>' +
  escape(text) +
  '</option>';
function register() {
  const options = [
    ['', t('All visits', 'सभी विज़िट')],
    ['flag', t('For review', 'समीक्षा हेतु')],
    ['pending', t('On device', 'फ़ोन पर')],
  ];
  return (
    heading(
      t('Visit register', 'विज़िट रजिस्टर'),
      t('Confirmed entries from your household visits.', 'आपकी पुष्टि की हुई गृह विज़िट।'),
    ) +
    pendingPanel() +
    panel(
      t('Your records', 'आपके रिकॉर्ड'),
      '<div class="filters"><input id="search" aria-label="Search households" placeholder="' +
        t('Search by household name', 'परिवार के नाम से खोजें') +
        '" value="' +
        escape(search) +
        '"><select id="listFilter" aria-label="Visit filter">' +
        options.map(([k, v]) => option(k, v, listFilter)).join('') +
        '</select></div><div id="rowlist">' +
        filteredRows() +
        '</div>',
      action('csv', t('Export CSV', 'CSV डाउनलोड'), 'download', 'rowlink'),
    )
  );
}
function filteredRows() {
  return rows(
    workerVisits().filter((v) => {
      const p = person(v.person);
      return (
        (!search || (p.name + ' ' + p.hi).toLowerCase().includes(search.toLowerCase())) &&
        (!listFilter || (listFilter === 'flag' ? reasons(v).length && !v.reviewed : v.pending))
      );
    }),
  );
}
function follow() {
  return (
    heading(
      t('Follow-ups', 'अगली मुलाकातें'),
      t(
        'Households with a recorded return date. Entries needing review appear first.',
        'तारीख वाले घर। समीक्षा वाले घर पहले हैं।',
      ),
    ) +
    panel(
      t('Visit plan', 'विज़िट योजना'),
      '<select id="dateFilter" aria-label="Follow-up date">' +
        option('today', t('Due through today', 'आज तक'), dateFilter) +
        option('tomorrow', t('Tomorrow', 'कल'), dateFilter) +
        '</select>' +
        rows(due(dateFilter), 'follow'),
      action('readPlan', t('Read aloud', 'सुनें'), 'sound', 'rowlink'),
    )
  );
}
function supervisor() {
  const flags = visits.filter(
    (v) =>
      !v.pending &&
      reasons(v).length &&
      (reviewFilter === 'all' || (reviewFilter === 'done') === !!v.reviewed) &&
      (!reasonFilter || reasons(v).includes(reasonFilter)),
  );
  return (
    heading(
      t('Supervisor review', 'पर्यवेक्षक समीक्षा'),
      t(
        'ANM review queue across three villages. Open an entry to see the measurement behind each flag.',
        'तीन गाँवों की समीक्षा सूची। कारण और माप देखने के लिए विज़िट खोलें।',
      ),
    ) +
    panel(
      t('Flagged visits', 'समीक्षा वाली विज़िट'),
      '<div class="filters"><select id="reviewFilter" aria-label="Review status">' +
        [
          ['open', t('Awaiting review', 'समीक्षा बाकी')],
          ['done', t('Reviewed', 'देख लिया')],
          ['all', t('All flagged visits', 'सभी')],
        ]
          .map(([k, v]) => option(k, v, reviewFilter))
          .join('') +
        '</select><select id="reasonFilter" aria-label="Reason">' +
        option('', t('All reasons', 'सभी कारण'), reasonFilter) +
        Object.keys(translations)
          .filter((k) => k !== 'swelling')
          .map((k) => option(k, why(k), reasonFilter))
          .join('') +
        '</select></div>' +
        rows(flags, 'supervisor'),
      action('share', t('Pair a device', 'दूसरा डिवाइस जोड़ें'), 'copy', 'rowlink'),
    )
  );
}
function render() {
  const focused = document.activeElement;
  if (focused?.id === 'search' && page === 'visits' && !$('sheet').open) {
    $('rowlist').innerHTML = filteredRows();
    return;
  }
  document.documentElement.lang = language;
  $('sidebar').innerHTML =
    '<button class="brand" data-act="home">' +
    mark +
    '<span>ASHA Saathi<small>' +
    t('Field register', 'फील्ड रजिस्टर') +
    '</small></span></button><nav class="nav" aria-label="Main">' +
    navPages
      .map(
        ([key, ic, en, hi], i) =>
          (i === 3 ? '<div class="division">' : '') +
          '<button aria-label="' +
          t(en, hi) +
          '" data-act="' +
          key +
          '" class="' +
          (key === page ? 'active' : '') +
          '" ' +
          (key === page ? 'aria-current="page"' : '') +
          '>' +
          icon(ic) +
          '<span>' +
          t(en, hi) +
          '</span></button>' +
          (i === 3 ? '</div>' : ''),
      )
      .join('') +
    '</nav><div class="sidefoot">' +
    action('help', t('Voice guide', 'वॉइस गाइड'), 'help', 'help') +
    '<div class="profile"><span class="avatar a1">SK</span><div><b>' +
    t('Sunita Kumari', 'सुनीता कुमारी') +
    '</b><small>' +
    t('Demo ASHA worker', 'डेमो आशा कार्यकर्ता') +
    '</small></div></div></div>';
  $('topbar').innerHTML =
    '<span class="mobilebrand">' +
    mark +
    'ASHA Saathi</span><span class="topname">' +
    icon('book') +
    t('Field workspace', 'फील्ड कार्यक्षेत्र') +
    '</span><div class="topright"><span class="status ' +
    (!connected || confirmed.length ? 'pending' : '') +
    '"><i></i>' +
    (confirmed.length
      ? confirmed.length + ' ' + t('to sync', 'सिंक बाकी')
      : connected
        ? t('Synced', 'सिंक हो गया')
        : t('Offline', 'ऑफ़लाइन')) +
    '</span>' +
    action('language', language === 'en' ? 'हिन्दी' : 'English', 'globe', 'tool') +
    action(
      'help',
      '<span class="sr">' + t('Voice guide', 'वॉइस गाइड') + '</span>',
      'help',
      'tool guide',
    ) +
    '</div>';
  $('main').innerHTML =
    { home, visits: register, follow, supervisor }[page]() +
    '<p class="demo-label">' +
    t(
      'Practice register · Use fictional visits only.',
      'अभ्यास रजिस्टर · केवल काल्पनिक जानकारी दर्ज करें।',
    ) +
    '</p>';
}
function sheet(title, body, name) {
  stage = name;
  $('sheetBody').innerHTML =
    '<div class="sheethead"><h2 id="sheetTitle">' +
    title +
    '</h2>' +
    action('close', '<span class="sr">' + t('Close', 'बंद करें') + '</span>', 'close', 'iconbtn') +
    '</div>' +
    body;
  if (!$('sheet').open) $('sheet').showModal();
}
function endMedia() {
  session++;
  stopMic?.(true);
  stopMic = null;
  stopReading();
  exampleAudio?.pause();
  exampleAudio = null;
}
function closeSheet() {
  if (recordingUrl) {
    URL.revokeObjectURL(recordingUrl);
    recordingUrl = '';
  }
  endMedia();
  stage = '';
  voiceMode = false;
  originAudio = null;
  message = '';
  suggestions = {};
  $('sheet').close();
  void local().then(render);
}
function go(newPage) {
  closeSheet();
  page = newPage;
  render();
  window.scrollTo(0, 0);
  $('main').focus({ preventScroll: true });
}
function setup(sample = false) {
  endMedia();
  draft = null;
  originAudio = null;
  message = '';
  voiceMode = false;
  sheet(
    sample
      ? t('Try a recorded visit', 'रिकॉर्ड की हुई विज़िट सुनें')
      : t('Record a home visit', 'गृह विज़िट दर्ज करें'),
    '<p class="sub">' +
      (sample
        ? t(
            'A fictional worker’s audio goes through the same speech engine as your microphone.',
            'एक काल्पनिक रिकॉर्डिंग उसी वाणी इंजन से गुज़रेगी।',
          )
        : t(
            'Speak a registered name, pregnancy month, BP and any other details. Pause when you finish.',
            'नाम, गर्भावस्था का महीना, बीपी और अन्य विवरण बोलें। पूरा होने पर रुकें।',
          )) +
      '</p><p class="notice">' +
      t('Practice household', 'अभ्यास परिवार') +
      ' · Rekha Devi / रेखा देवी</p><label class="field">' +
      t('Spoken language', 'बोलने की भाषा') +
      '<select id="voiceLang">' +
      option('hi', 'हिन्दी', dictation) +
      option('en', 'English (India)', dictation) +
      '</select></label>' +
      (providers.sarvam
        ? '<label class="field">' +
          t('Speech engine', 'वाणी इंजन') +
          '<select id="engine">' +
          option(
            'cloud',
            t(
              'Sarvam · sends demo audio and readback text',
              'Sarvam · डेमो ऑडियो और टेक्स्ट भेजें',
            ),
            localOnly() ? 'local' : 'cloud',
          ) +
          option(
            'local',
            t('Bundled · app server only', 'केवल ऐप सर्वर'),
            localOnly() ? 'local' : 'cloud',
          ) +
          '</select></label>'
        : '') +
      '<div class="actions">' +
      action(
        sample ? 'playSample' : 'listen',
        sample
          ? t('Play and transcribe', 'सुनें और लिखें')
          : t('Turn on microphone', 'माइक चालू करें'),
        sample ? 'play' : 'mic',
        'primary',
      ) +
      (!sample ? action('type', t('Enter transcript', 'ट्रांसक्रिप्ट लिखें'), 'book') : '') +
      '</div>',
    'setup',
  );
}
function trackVoice() {
  if ($('engine')) localStorage.setItem('saathi-local', $('engine').value === 'local' ? '1' : '0');
  dictation = $('voiceLang')?.value || dictation;
  localStorage.setItem('saathi-voice', dictation);
}
function typed(correction = false) {
  endMedia();
  voiceMode = false;
  sheet(
    correction
      ? t('Correct by transcript', 'बोलकर या लिखकर सुधारें')
      : t('Enter visit transcript', 'विज़िट की प्रतिलिपि'),
    '<p class="sub">' +
      t(
        'Use device dictation, Wispr Flow, or type what was said.',
        'डिवाइस डिक्टेशन, Wispr Flow या कीबोर्ड से बोले गए शब्द भरें।',
      ) +
      '</p><textarea id="words" class="draftbox" aria-label="Visit transcript"></textarea><div class="actions">' +
      action(
        correction ? 'applyText' : 'parseText',
        t('Check fields', 'फ़ील्ड जाँचें'),
        'check',
        'primary',
      ) +
      '</div>',
    'typed',
  );
  $('words').focus();
}
function fresh() {
  return {
    id: crypto.randomUUID(),
    at: new Date().toISOString(),
    person: '',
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
    t('Voice guide', 'वॉइस गाइड'),
    '<p class="sub">' +
      t(
        'From My day, start recording and choose Hindi or English. Say one of these in your selected language.',
        'मेरा दिन से रिकॉर्डिंग शुरू करें। अपनी भाषा में बोलें।',
      ) +
      '</p><ul class="help-list"><li>“Rekha Devi, सातवां महीना, BP एक सौ चालीस बाय नब्बे।”</li><li>“Rekha Devi, seven months, blood pressure 140 over 90.”</li><li>“कल किसके घर जाना है?” / “Tomorrow’s visits.”</li><li>“रेखा की पिछली विज़िट” / “Last visit for Rekha.”</li></ul><p class="notice">' +
      t(
        'After readback, say “confirm” or “haan” to save. Say “no, BP 130 over 90” to correct. Say “repeat” to hear it again or “stop” to pause. You can also edit each field on screen.',
        'सुनने के बाद “हाँ” कहें। सुधार के लिए “नहीं, बीपी 130 बाय 90” बोलें। “दोबारा बोलो” से सुनें और “रुको” से रोकें।',
      ) +
      '</p><p class="sub">' +
      t(
        'The bundled engine runs on the app server. Selecting Sarvam sends the fictional audio and readback text to Sarvam. Offline recordings stay on this device until it reconnects. Only confirmed visits reach the demo register.',
        'वाणी पहचान ऐप के सर्वर पर चलती है। ऑफ़लाइन रिकॉर्डिंग डिवाइस पर रहेगी। केवल पुष्टि की गई विज़िट रजिस्टर में जाती है।',
      ) +
      '</p>',
    'help',
  );
}
function formIssue(code) {
  const labels = {
    person: t('Choose the registered household.', 'परिवार चुनें।'),
    empty: t('Add at least one observed detail.', 'कम से कम एक विवरण भरें।'),
    systolic: t('Check both BP values and their order.', 'बीपी की दोनों संख्याएँ जाँचें।'),
    diastolic: t('Check the lower BP value.', 'बीपी की निचली संख्या जाँचें।'),
    month: t('Check the pregnancy month (1–10).', 'गर्भावस्था का महीना जाँचें (1–10)।'),
    hb: t('Check the haemoglobin measurement.', 'हीमोग्लोबिन जाँचें।'),
    weight: t('Check the weight in kilograms.', 'वज़न जाँचें।'),
    next: t('Choose a valid follow-up date.', 'सही तारीख चुनें।'),
  };
  return labels[code] || t('Check the recorded details.', 'जानकारी जाँचें।');
}
const uiField = () => ({
  age: t('Age · years', 'उम्र · वर्ष'),
  month: t('Pregnancy month', 'गर्भावस्था का महीना'),
  systolic: t('BP upper · mmHg', 'ऊपरी बीपी · mmHg'),
  diastolic: t('BP lower · mmHg', 'निचला बीपी · mmHg'),
  hb: t('Haemoglobin · g/dL', 'हीमोग्लोबिन · g/dL'),
  weight: t('Weight · kg', 'वज़न · kg'),
  next: t('Next visit', 'अगली विज़िट'),
});
function review(autoplay = false) {
  const labels = uiField(),
    warnings = reasons(draft);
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
        escape(draft[k]) +
        '" placeholder="—"></label>',
    )
    .join('');
  sheet(
    t('Check the visit', 'विज़िट जाँचें'),
    (draft.heard ? '<blockquote class="transcript">' + escape(draft.heard) + '</blockquote>' : '') +
      '<div class="fieldgrid"><label class="wide">' +
      t('Registered household', 'परिवार') +
      '<select id="v-person">' +
      option('', t('Choose a household', 'परिवार चुनें'), draft.person) +
      households.map((p) => option(p.id, label(p) + ' · ' + p.village, draft.person)).join('') +
      '</select></label>' +
      values +
      '<label>' +
      t('Iron tablets', 'आयरन की गोली') +
      '<select id="v-iron">' +
      option('', t('Unstated', 'नहीं बताया'), draft.iron == null ? '' : String(draft.iron)) +
      option('true', t('Taking', 'ले रही हैं'), String(draft.iron)) +
      option('false', t('Not taking', 'नहीं ले रही हैं'), String(draft.iron)) +
      '</select></label></div>' +
      '<div class="checks">' +
      Object.entries(signs)
        .map(
          ([k, v]) =>
            '<label><input type="checkbox" data-sign="' +
            k +
            '" ' +
            (draft.symptoms.includes(k) ? 'checked' : '') +
            '>' +
            t(...v) +
            '</label>',
        )
        .join('') +
      '</div>' +
      '<div id="flags">' +
      flagsHtml(warnings) +
      '</div><p class="error" id="problem" role="alert">' +
      escape(message) +
      '</p><div class="actions">' +
      action('save', t('Confirm visit', 'विज़िट की पुष्टि'), 'check', 'primary') +
      action('correct', t('Speak a correction', 'बोलकर सुधारें'), 'mic') +
      action('read', t('Read back', 'सुनें'), 'sound', 'textbtn') +
      (providers.gemini && draft.heard && !localOnly()
        ? action(
            'suggest',
            t('Check missed fields with Gemini', 'Gemini से छूटे फ़ील्ड जाँचें'),
            'book',
            'textbtn',
          )
        : '') +
      '</div>',
    'review',
  );
  if (autoplay) readDraft(voiceMode);
}
function flagsHtml(flags) {
  return flags.length
    ? '<div class="notice warn">' +
        icon('flag') +
        ' ' +
        t('For ANM review', 'एएनएम समीक्षा हेतु') +
        ' · ' +
        flags.map(why).join(' · ') +
        '</div>'
    : '';
}
function gather() {
  if (stage !== 'review') return;
  for (const k of Object.keys(uiField())) {
    const value = $('v-' + k).value;
    draft[k] = k === 'next' ? value : value === '' ? null : Number(value);
  }
  draft.person = $('v-person').value;
  const iron = $('v-iron').value;
  draft.iron = iron === '' ? null : iron === 'true';
  draft.symptoms = [...document.querySelectorAll('[data-sign]:checked')].map(
    (el) => el.dataset.sign,
  );
}
function readDraft(listenAfter = false) {
  gather();
  const token = session,
    msg =
      summary(draft, dictation) +
      (dictation === 'hi'
        ? ' सही है? हाँ कहें या सुधार बोलें।'
        : ' Is that correct? Say confirm, or speak a correction.');
  speak(msg, dictation, () => {
    if (listenAfter && token === session && stage === 'review') startListening(true);
  });
}
function processWords(words, correction = false, autoRead = true) {
  const text = normalize(words),
    yes = /^(?:yes|confirm|confirm visit|save|save visit|haan|han|हाँ|हां|सही है|सेव करो|जी हाँ)$/u;
  if (/^(?:stop|ruko|रुको|बस)$/u.test(text)) {
    voiceMode = false;
    if (correction) review();
    else closeSheet();
    return;
  }
  if (/^(?:back|go back|peeche jao|पीछे जाओ)$/u.test(text)) {
    if (correction) review();
    else go('home');
    return;
  }
  if (correction && yes.test(text)) {
    saveVisit();
    return;
  }
  if (correction && /^(?:repeat|read back|dobara bolo|दोबारा बोलो|फिर से बोलो)$/u.test(text)) {
    review(true);
    return;
  }
  if (
    !correction &&
    /(?:tomorrow|कल|kal)/u.test(text) &&
    /(?:किस|घर|visit|visits|kiske|plan|सूची)/u.test(text) &&
    !/(?:next visit|agli visit|अगली)/u.test(text)
  ) {
    dateFilter = 'tomorrow';
    go('follow');
    readPlan();
    return;
  }
  if (!correction && /(?:last visit|पिछली|पिछला|pichhli|pichli)/u.test(text)) {
    const found = findPeople(words),
      last = visits.find((v) => found.length === 1 && v.person === found[0].id);
    if (last) {
      detail(last.id);
      speak(summary(last, dictation), dictation);
    } else {
      toast(t('Could not identify a previous visit.', 'पिछली विज़िट नहीं मिली।'));
      setup();
    }
    return;
  }
  if (!correction) draft = fresh();
  const changes = extract(words, correction ? draft.symptoms : []);
  if (correction && !Object.keys(changes).length) {
    message = t(
      'No field change recognised. Speak the field and value again, or edit it below.',
      'सुधार समझ नहीं आया। फ़ील्ड और मान फिर बोलें या नीचे बदलें।',
    );
    voiceMode = false;
  } else
    message = Object.keys(changes).length
      ? ''
      : t(
          'Check the transcript and fill the fields you heard.',
          'प्रतिलिपि जाँचें और सुनी हुई जानकारी भरें।',
        );
  Object.assign(draft, changes);
  draft.heard = correction ? (draft.heard + ' / ' + words).slice(-3500) : words;
  review(autoRead);
}
let saving = false;
async function saveVisit() {
  if (saving || !draft) return;
  gather();
  const problem = validate(draft);
  if (problem) {
    message = formIssue(problem);
    voiceMode = false;
    review();
    $('v-' + problem)?.focus();
    return;
  }
  saving = true;
  endMedia();
  try {
    const { heard, ...values } = draft;
    await confirmLocal(
      idkey('outbox', draft.id),
      { ...values, confirmed: true },
      originAudio ? idkey('audio', originAudio) : null,
    );
    const id = draft.id;
    originAudio = null;
    draft = null;
    closeSheet();
    await sync();
    const pending = confirmed.some((v) => v.id === id);
    const msg = pending
      ? t(
          'Visit confirmed on device. It will sync when connected.',
          'विज़िट फ़ोन पर सुरक्षित है। कनेक्शन आने पर सिंक होगी।',
        )
      : t('Visit confirmed and synced.', 'विज़िट दर्ज और सिंक हो गई।');
    toast(msg);
    speak(msg, language);
  } catch {
    message = t(
      'Device storage could not save this visit. Keep it open and retry.',
      'फ़ोन पर सहेजने में समस्या है। फिर कोशिश करें।',
    );
    if (draft) review();
  } finally {
    saving = false;
  }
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
async function startListening(correction = false) {
  if (stage === 'review') gather();
  trackVoice();
  endMedia();
  const token = session;
  voiceMode = true;
  sheet(
    correction
      ? t('Confirm or correct', 'पुष्टि या सुधार बोलें')
      : t('Listening to your visit', 'आपकी विज़िट सुन रहे हैं'),
    '<div class="listen"><span class="micdisc">' +
      icon('mic') +
      '</span><h3>' +
      t('Speak when ready', 'तैयार हों तो बोलें') +
      '</h3><p class="sub">' +
      (correction
        ? t(
            'Say “confirm”, or say the field and its new value.',
            '“हाँ” या फ़ील्ड और उसका सही मान बोलें।',
          )
        : t('Pause for two seconds to finish.', 'पूरा होने पर दो सेकंड रुकें।')) +
      '</p><div class="meter"><i id="volume"></i></div><span id="seconds">0:00</span></div><div class="actions">' +
      action('finish', t('Finish recording', 'रिकॉर्डिंग पूरी करें'), 'stop', 'primary') +
      action(
        correction ? 'editCorrection' : 'type',
        t('Use transcript', 'प्रतिलिपि लिखें'),
        'book',
      ) +
      '</div>',
    'listen',
  );
  try {
    const stop = await record(
      (rms, seconds) => {
        if (token !== session) return;
        if ($('volume')) $('volume').style.width = Math.min(100, rms * 800) + '%';
        if ($('seconds'))
          $('seconds').textContent =
            Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
      },
      (blob, hasSpeech) => {
        if (token !== session) return;
        stopMic = null;
        if (!hasSpeech) {
          voiceMode = false;
          recover(
            t(
              'No clear speech detected. Move closer and try again.',
              'आवाज़ स्पष्ट नहीं थी। पास से फिर बोलें।',
            ),
            correction,
          );
          return;
        }
        handleAudio(blob, correction, token);
      },
    );
    if (token === session) stopMic = stop;
    else stop(true);
  } catch {
    if (token === session)
      recover(
        t(
          'Microphone unavailable. Allow microphone access on localhost or HTTPS, use device dictation, or try the recorded sample.',
          'माइक उपलब्ध नहीं है। अनुमति दें, डिक्टेशन करें या उदाहरण आज़माएँ।',
        ),
        correction,
      );
  }
}
function recover(msg, correction) {
  voiceMode = false;
  sheet(
    t('Voice input', 'वॉइस इनपुट'),
    '<p class="notice">' +
      escape(msg) +
      '</p><div class="actions">' +
      action(
        correction ? 'correct' : 'listen',
        t('Try microphone again', 'फिर रिकॉर्ड करें'),
        'mic',
        'primary',
      ) +
      action(
        correction ? 'editCorrection' : 'type',
        t('Use transcript', 'प्रतिलिपि लिखें'),
        'book',
      ) +
      (correction
        ? action('backReview', t('Review fields', 'जानकारी देखें'))
        : action('example', t('Try sample', 'उदाहरण सुनें'), 'play')) +
      '</div>',
    'recover',
  );
}
async function handleAudio(blob, correction, token, useLocal = localOnly()) {
  const id = originAudio || crypto.randomUUID();
  const clip = {
    id,
    at: new Date().toISOString(),
    blob,
    lang: dictation,
    correction,
    local: useLocal,
    base: correction ? structuredClone(draft) : null,
  };
  activeRequest = true;
  originAudio = id;
  try {
    await put(idkey('audio', id), clip);
    if (token !== session) return;
    busy(
      t('Transcribing visit', 'प्रतिलिपि बन रही है'),
      clip.local || !providers.sarvam
        ? t(
            'Processing locally. On first use, the server downloads the speech model once.',
            'पहली बार सर्वर वाणी मॉडल डाउनलोड करेगा। इसके बाद रिकॉर्डिंग यहीं पढ़ी जाएगी।',
          )
        : t('Reading the recording on the app server…', 'ऐप सर्वर पर रिकॉर्डिंग पढ़ी जा रही है…'),
    );
    if (!navigator.onLine) throw Error('offline');
    const { text } = await api(speechPath(dictation, clip.local), { method: 'POST', body: blob });
    await put(idkey('audio', id), { ...clip, text });
    if (token !== session) return;
    // A voice command can confirm only the draft that was active when recorded.
    if (
      correction &&
      /^(?:yes|confirm|confirm visit|save|save visit|haan|han|हाँ|हां|सही है|सेव करो|जी हाँ)$/u.test(
        normalize(text),
      )
    ) {
      await saveVisit();
      return;
    }
    const isLookup =
      !correction &&
      /(?:tomorrow|last visit|कल|पिछली|kal kiske)/iu.test(text) &&
      !/(?:next visit|अगली)/iu.test(text);
    processWords(text, correction, true);
    if (isLookup && !['review', 'listen'].includes(stage)) await remove(idkey('audio', id));
  } catch (err) {
    voiceMode = false;
    if (token !== session) return;
    if (err.status === 422) {
      await put(idkey('audio', id), { ...clip, needsRetry: true });
    }
    if (await get(idkey('audio', id))) {
      sheet(
        t('Recording kept on this device', 'रिकॉर्डिंग फ़ोन पर सुरक्षित है'),
        '<p class="notice">' +
          (err.status === 422
            ? t(
                'Speech was unclear. Listen to the recording and enter the words, or record again.',
                'आवाज़ साफ़ नहीं थी। सुनें, प्रतिलिपि भरें या फिर बोलें।',
              )
            : t(
                'Open Saved recordings to review it. Transcription will retry when the register reconnects.',
                'सहेजी गई रिकॉर्डिंग से इसे खोलें। कनेक्शन आने पर फिर कोशिश होगी।',
              )) +
          '</p>' +
          action('close', t('Back to register', 'रजिस्टर पर लौटें'), 'book', 'primary'),
        'queued',
      );
    } else
      recover(
        t(
          'Device storage is unavailable. Try again or use transcript entry.',
          'फ़ोन स्टोरेज उपलब्ध नहीं है। फिर कोशिश करें।',
        ),
        correction,
      );
  } finally {
    activeRequest = false;
    await local();
    render();
  }
}
async function playSample() {
  trackVoice();
  endMedia();
  const token = session;
  voiceMode = false;
  busy(
    t('Sample home visit', 'उदाहरण गृह विज़िट'),
    t('Playing the fictional visit before transcription…', 'ट्रांसक्रिप्शन से पहले उदाहरण सुनें…'),
  );
  const url = '/example-' + dictation + '.wav';
  try {
    const response = await fetch(url);
    if (!response.ok) throw Error();
    const blob = await response.blob();
    if (token !== session) return;
    exampleAudio = new Audio(url);
    exampleAudio.onended = () => {
      if (token === session) handleAudio(blob, false, token);
    };
    await exampleAudio.play();
  } catch {
    if (token === session)
      recover(
        t(
          'The sample could not play. Try a microphone or enter a transcript.',
          'उदाहरण नहीं चला। माइक या प्रतिलिपि आज़माएँ।',
        ),
        false,
      );
  }
}
let recordingUrl = '';
async function resumeClip(id) {
  const clip = await get(idkey('audio', id));
  if (!clip) return;
  originAudio = id;
  draft = clip.base ? structuredClone(clip.base) : null;
  voiceMode = false;
  dictation = clip.lang;
  if (clip.text) {
    // Delayed clips always return to a human review screen before writing.
    if (clip.correction && draft) {
      Object.assign(draft, extract(clip.text, draft.symptoms));
      draft.heard += ' / ' + clip.text;
      review();
    } else {
      draft = fresh();
      Object.assign(draft, extract(clip.text));
      draft.heard = clip.text;
      review();
    }
    return;
  }
  if (recordingUrl) URL.revokeObjectURL(recordingUrl);
  recordingUrl = URL.createObjectURL(clip.blob);
  sheet(
    t('Saved voice note', 'सुरक्षित वॉइस नोट'),
    '<audio controls src="' +
      recordingUrl +
      '"></audio><div class="actions">' +
      action('retryAudio', t('Retry transcription', 'फिर से लिखें'), 'sync', 'primary') +
      action(
        clip.correction ? 'editCorrection' : 'type',
        t('Enter transcript', 'प्रतिलिपि भरें'),
        'book',
      ) +
      action('discardClip', t('Discard recording', 'रिकॉर्डिंग हटाएँ'), 'close', 'textbtn') +
      '</div>',
    'resume',
  );
}
function detail(id) {
  const v = visits.find((v) => v.id === id);
  if (!v) return;
  activeVisit = id;
  const p = person(v.person),
    labels = uiField();
  const data = [
    ...Object.entries(labels).map(([k, l]) => [l, v[k] ?? '—']),
    [
      t('Iron tablets', 'आयरन की गोली'),
      v.iron == null
        ? '—'
        : v.iron
          ? t('Taking', 'ले रही हैं')
          : t('Not taking', 'नहीं ले रही हैं'),
    ],
    [
      t('Reported signs and history', 'दर्ज लक्षण और इतिहास'),
      v.symptoms.map((s) => t(...signs[s])).join(', ') || '—',
    ],
  ];
  sheet(
    escape(label(p)),
    '<p class="sub">' +
      escape(recordedBy(v)) +
      ' · ' +
      escape(p.village) +
      ' · ' +
      when(v.at) +
      '</p>' +
      flagsHtml(reasons(v)) +
      '<div class="snapshot fieldgrid">' +
      data
        .map(
          ([k, val]) =>
            '<div class="field">' + escape(k) + '<b>' + escape(val || '—') + '</b></div>',
        )
        .join('') +
      '</div><div class="actions">' +
      action('readDetail', t('Read back', 'सुनें'), 'sound') +
      (page === 'supervisor' && reasons(v).length && !v.reviewed
        ? action('markReviewed', t('Mark reviewed', 'समीक्षा पूरी करें'), 'check', 'primary')
        : '') +
      '</div>',
    'detail',
  );
}
function readPlan() {
  const list = due(dateFilter),
    prefix = dictation === 'hi' ? 'विज़िट सूची। ' : 'Visit plan. ';
  speak(
    prefix +
      (list.length
        ? list.map((v) => summary(v, dictation)).join(' ')
        : dictation === 'hi'
          ? 'कोई मुलाकात दर्ज नहीं है।'
          : 'No scheduled visits.'),
    dictation,
  );
}
function downloadCSV() {
  const headers = [
    'Household',
    'Village',
    'ASHA',
    'Visit time',
    'Pregnancy month',
    'BP upper',
    'BP lower',
    'Hb g/dL',
    'Weight kg',
    'Iron tablets',
    'Symptoms',
    'Next visit',
    'Review reasons',
  ];
  const data = workerVisits().map((v) => {
    const p = person(v.person);
    return [
      p.name,
      p.village,
      recordedBy(v),
      v.at,
      v.month,
      v.systolic,
      v.diastolic,
      v.hb,
      v.weight,
      v.iron == null ? '' : v.iron ? 'Yes' : 'No',
      v.symptoms.map((s) => signs[s][0]).join(', '),
      v.next,
      reasons(v)
        .map((k) => translations[k][0])
        .join(', '),
    ];
  });
  const csv = [headers, ...data]
    .map((r) => r.map((x) => '"' + String(x ?? '').replaceAll('"', '""') + '"').join(','))
    .join('\r\n');
  const url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'asha-visit-register-' + dateKey() + '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
document.addEventListener('click', async (e) => {
  const button = e.target.closest('[data-act]');
  if (!button) return;
  const act = button.dataset.act;
  if (navPages.some((n) => n[0] === act)) {
    go(act);
    return;
  }
  try {
    switch (act) {
      case 'close':
        closeSheet();
        break;
      case 'language':
        language = language === 'hi' ? 'en' : 'hi';
        dictation = language;
        localStorage.setItem('saathi-language', language);
        localStorage.setItem('saathi-voice', dictation);
        render();
        break;
      case 'record':
        setup();
        break;
      case 'example':
        setup(true);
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
        stopMic?.();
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
        voiceMode = false;
        const token = session;
        const transcript = draft.heard;
        button.disabled = true;
        button.textContent = t('Checking transcript…', 'जाँच हो रही है…');
        try {
          const result = await api('suggest', { method: 'POST', body: transcript });
          if (token !== session || stage !== 'review') break;
          gather();
          suggestions = Object.fromEntries(
            Object.entries(result).filter(([k]) => draft[k] == null),
          );
          if (!Object.keys(suggestions).length) {
            message = t('No additional measurements found.', 'कोई अतिरिक्त माप नहीं मिला।');
            review();
            break;
          }
          sheet(
            t('Check suggested fields', 'सुझाए गए फ़ील्ड जाँचें'),
            Object.entries(suggestions)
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
              action(
                'applySuggestions',
                t('Use these fields', 'इन फ़ील्ड का उपयोग करें'),
                'check',
                'primary',
              ) +
              action('backReview', t('Keep my fields', 'मौजूदा फ़ील्ड रखें')) +
              '</div>',
            'suggestions',
          );
        } catch {
          if (token === session) {
            message = t(
              'Gemini unavailable. Continue checking the visit fields.',
              'Gemini उपलब्ध नहीं है। जानकारी जाँचें।',
            );
            review();
          }
        }
        break;
      }
      case 'applySuggestions':
        for (const [k, item] of Object.entries(suggestions))
          if (draft[k] == null) draft[k] = item.value;
        suggestions = {};
        message = '';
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
      case 'readDetail':
        speak(
          summary(
            visits.find((v) => v.id === activeVisit),
            dictation,
          ),
          dictation,
        );
        break;
      case 'readPlan':
        readPlan();
        break;
      case 'csv':
        downloadCSV();
        break;
      case 'resume':
        await resumeClip(button.dataset.id);
        break;
      case 'retryAudio': {
        const clip = await get(idkey('audio', originAudio));
        if (clip) await handleAudio(clip.blob, clip.correction, session, clip.local);
        break;
      }
      case 'discardClip':
        sheet(
          t('Discard this recording?', 'रिकॉर्डिंग हटाएँ?'),
          '<p class="sub">' +
            t(
              'The saved audio will be removed from this device.',
              'यह रिकॉर्डिंग इस डिवाइस से हट जाएगी।',
            ) +
            '</p><div class="actions">' +
            action('confirmDiscard', t('Discard', 'हटाएँ'), 'close', 'primary') +
            action('cancelDiscard', t('Keep recording', 'रिकॉर्डिंग रखें')) +
            '</div>',
          'discard',
        );
        break;
      case 'cancelDiscard':
        await resumeClip(originAudio);
        break;
      case 'confirmDiscard':
        await remove(idkey('audio', originAudio));
        closeSheet();
        break;
      case 'markReviewed':
        button.disabled = true;
        await api('review?id=' + encodeURIComponent(activeVisit), { method: 'POST' });
        closeSheet();
        await sync();
        toast(t('Review recorded', 'समीक्षा दर्ज हो गई'));
        break;
      case 'share': {
        const url = new URL(location.pathname, location.origin);
        url.hash = 'register=' + space;
        sheet(
          t('Pair a demo device', 'डेमो डिवाइस जोड़ें'),
          '<p class="sub">' +
            t(
              'Open this link on the second device to see this practice register. Both devices need access to the same running app.',
              'इसी अभ्यास रजिस्टर को देखने के लिए दूसरे डिवाइस पर यह लिंक खोलें। दोनों डिवाइस ऐप सर्वर से जुड़े हों।',
            ) +
            '</p><input readonly id="shareUrl" class="draftbox" value="' +
            escape(url.href) +
            '">' +
            action('copyLink', t('Copy link', 'लिंक कॉपी करें'), 'copy', 'primary'),
          'share',
        );
        break;
      }
      case 'copyLink':
        await navigator.clipboard.writeText($('shareUrl').value);
        toast(t('Pairing link copied', 'लिंक कॉपी हो गया'));
        break;
    }
  } catch {
    button.disabled = false;
    toast(
      t(
        'Action could not finish. Check the connection and retry.',
        'कार्रवाई पूरी नहीं हुई। कनेक्शन जाँचें और फिर कोशिश करें।',
      ),
    );
  }
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'search') {
    search = e.target.value;
    $('rowlist').innerHTML = filteredRows();
  }
  if (stage === 'review' && e.target.closest('#sheetBody')) {
    gather();
    $('flags').innerHTML = flagsHtml(reasons(draft));
    message = '';
    $('problem').textContent = '';
    stopReading();
  }
});
document.addEventListener('change', (e) => {
  const value = e.target.value;
  switch (e.target.id) {
    case 'engine':
    case 'voiceLang':
      trackVoice();
      return;
    case 'listFilter':
      listFilter = value;
      break;
    case 'dateFilter':
      dateFilter = value;
      break;
    case 'reviewFilter':
      reviewFilter = value;
      break;
    case 'reasonFilter':
      reasonFilter = value;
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
  connected = false;
  render();
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) sync();
});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
await local();
render();
await sync();
setInterval(() => {
  if (!document.hidden && navigator.onLine) sync();
}, 15000);
