import { attachReaders, labelsAloud } from '../voice/labels.mjs';
import {
  state,
  $,
  locale,
  ui,
  mark,
  escape,
  navPages,
  action,
  preference,
} from '../state.mjs';
import { filteredRows, register, follow, supervisor } from './supervisor.mjs';
import { icon } from '../icons.mjs';
import { languagePack } from '../i18n/catalog.mjs';
import { home } from './home.mjs';
import { motherPage } from './mother.mjs';
import { stopReading } from '../audio.mjs';
import { loadRegister } from '../sync.mjs';

function render() {
  const focused = document.activeElement;
  if (focused?.id === 'search' && state.page === 'visits' && !$('sheet').open) {
    $('rowlist').innerHTML = filteredRows();
    attachReaders($('rowlist'));
    return;
  }
  document.documentElement.classList.toggle('labels-aloud', labelsAloud());
  document.documentElement.lang = locale();
  document.querySelector('.skip').textContent = ui('backToRegister');
  document.title = 'ASHA Saathi · ' + ui('fieldRegister');
  $('sidebar').innerHTML =
    '<button class="brand" data-act="home">' +
    mark +
    '<span>ASHA Saathi<small>' +
    ui('fieldRegister') +
    '</small></span></button><nav class="nav" aria-label="' +
    escape(ui('mainNavigation')) +
    '">' +
    navPages
      .map(
        ([key, ic, title], i) =>
          (i === 3 ? '<div class="division">' : '') +
          '<button aria-label="' +
          ui(title) +
          '" data-act="' +
          key +
          '" class="' +
          (key === state.page ? 'active' : '') +
          '" ' +
          (key === state.page ? 'aria-current="page"' : '') +
          '>' +
          icon(ic) +
          '<span>' +
          ui(title) +
          '</span></button>' +
          (i === 3 ? '</div>' : ''),
      )
      .join('') +
    '</nav><div class="sidefoot">' +
    action('help', ui('voiceGuide'), 'help', 'help') +
    '<div class="profile"><span class="avatar a1">SK</span><div><b>' +
    escape(state.worker) +
    '</b><small>' +
    ui('demoAshaWorker') +
    '</small></div></div>' +
    action('signOut', '<span>' + ui('signOut') + '</span>', 'logout', 'help signout') +
    '</div>';
  $('topbar').innerHTML =
    '<span class="mobilebrand">' +
    mark +
    'ASHA Saathi</span><span class="topname">' +
    icon('book') +
    ui('fieldWorkspace') +
    '</span><div class="topright"><span class="status ' +
    (!state.connected || state.pendingCount ? 'pending' : '') +
    '"><i></i>' +
    (state.pendingCount
      ? state.pendingCount + ' ' + ui('toSync')
      : state.connected
        ? ui('synced')
        : ui('offline')) +
    '</span>' +
    (state.page !== 'home' ? action('command', ui('voiceInput'), 'mic', 'tool') : '') +
    '<button type="button" class="tool labels-toggle" data-act="labelsAloud" aria-pressed="' +
    labelsAloud() +
    '" title="' +
    escape(ui('readAloud')) +
    '">' +
    icon('sound') +
    '<span class="sr">' +
    ui('readAloud') +
    '</span></button>' +
    action('language', escape(languagePack(state.language).name), 'globe', 'tool') +
    action('help', '<span class="sr">' + ui('voiceGuide') + '</span>', 'help', 'tool guide') +
    action('signOut', '<span class="sr">' + ui('signOut') + '</span>', 'logout', 'tool signout-top') +
    '</div>';
  $('main').innerHTML =
    { home, visits: register, follow, supervisor, mother: motherPage }[state.page]() +
    '<p class="demo-label">' +
    ui('practiceRegisterUseFictionalVisitsOnly') +
    '</p>';
  attachReaders($('sidebar').querySelector('nav'));
  attachReaders($('topbar'));
  attachReaders($('main'));
}
function sheet(title, body, name) {
  state.stage = name;
  $('sheet').dataset.stage = name;
  $('sheet').classList.toggle('emergency', name === 'emergency');
  $('sheetBody').innerHTML =
    '<div class="sheethead"><h2 id="sheetTitle">' +
    title +
    '</h2>' +
    (!['listen', 'busy', 'live'].includes(name)
      ? action('command', '<span class="sr">' + ui('voiceInput') + '</span>', 'mic', 'tool')
      : '') +
    action('close', '<span class="sr">' + ui('close') + '</span>', 'close', 'iconbtn') +
    '</div>' +
    body;
  attachReaders($('sheetBody'));
  if (!$('sheet').open) $('sheet').showModal();
}
function endMedia() {
  state.session++;
  state.stopMic?.(true);
  state.stopMic = null;
  stopReading();
  state.exampleAudio?.pause();
  state.exampleAudio = null;
}
function closeSheet() {
  if (state.recordingUrl) {
    URL.revokeObjectURL(state.recordingUrl);
    state.recordingUrl = '';
  }
  endMedia();
  state.stage = '';
  state.voiceMode = false;
  state.originAudio = null;
  state.originalAudio = null;
  state.message = '';
  state.suggestions = {};
  $('sheet').close();
  void loadRegister().then(render);
}
function navigateTo(newPage) {
  closeSheet();
  state.page = newPage;
  // The supervisor keeps her own display language once she picks one in the top
  // bar; until then she sees the ASHA's, instead of a full-screen picker.
  state.language =
    localStorage.getItem(preference()) || localStorage.getItem('saathi-language') || state.language;
  state.dictation = state.language;
  render();
  window.scrollTo(0, 0);
  $('main').focus({ preventScroll: true });
}

export { render, endMedia, sheet, closeSheet, navigateTo };
