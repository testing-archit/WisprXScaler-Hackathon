import { blockAnalytics, drillDown } from '../analytics.mjs';
import { depthText } from '../i18n/depth.mjs';
import { state, escape, label, person, dayText, action } from '../state.mjs';
import { households, workers } from '../register.mjs';
import { icon } from '../icons.mjs';
import { severityChip } from './mother.mjs';
import { stockItems, stockStatus } from '../stock.mjs';
import { allChildren } from './growth.mjs';

const dt = (key, values) => depthText(state.language, key, values);

// A figure or bar that opens the list of women behind it.
const drill = (kind, value, inner, tip, cls = '') =>
  '<button type="button" class="drill pt ' +
  cls +
  '" data-act="drill" data-kind="' +
  kind +
  '" data-value="' +
  escape(value ?? '') +
  '" data-tip="' +
  escape(tip) +
  '" aria-label="' +
  escape(tip) +
  '">' +
  inner +
  '</button>';

function kpi(n, title, sub, kind, cls = '') {
  const inner = '<strong>' + (n ?? '—') + (typeof n === 'number' && title.includes('%') ? '' : '') + '</strong><span>' + escape(title) + '</span>' + (sub ? '<small>' + escape(sub) + '</small>' : '');
  return kind ? drill(kind, '', inner, title + ': ' + n, 'kpi ' + cls) : '<div class="kpi ' + cls + '">' + inner + '</div>';
}

export function analyticsView() {
  const a = blockAnalytics(households, state.visits, {
    worker: state.anWorker || '',
    fp: state.fp || [],
    growth: state.growth || [],
    children: allChildren(),
  });
  const k = a.kpis;
  const maxVillage = Math.max(1, ...a.byVillage.map((v) => v.urgent + v.review));
  const maxGroup = Math.max(1, ...a.byGroup.map((g) => g.count));
  const maxWeek = Math.max(1, ...a.weekly.map((w) => w.visits));
  const workerSelect =
    '<select id="anWorker" aria-label="' +
    escape(dt('allAshas')) +
    '"><option value="">' +
    escape(dt('allAshas')) +
    '</option>' +
    workers
      .map((w) => '<option value="' + escape(w) + '"' + (state.anWorker === w ? ' selected' : '') + '>' + escape(w) + '</option>')
      .join('') +
    '</select>';

  const kpis =
    '<div class="kpis">' +
    kpi(k.active, dt('kActive'), '', '') +
    kpi(k.highRisk, dt('kHighRisk'), dt('kUrgent', { n: k.urgent }), 'highRisk', k.highRisk ? 'alert' : '') +
    kpi(k.ancOnTrack == null ? '—' : k.ancOnTrack + '%', dt('kAnc'), dt('kAncSub'), 'ancMissed') +
    kpi(k.anaemia == null ? '—' : k.anaemia + '%', dt('kAnaemia'), dt('kSevere', { n: k.severeAnaemia }), 'anaemia', k.severeAnaemia ? 'alert' : '') +
    kpi(k.hbncOnTrack == null ? '—' : k.hbncOnTrack + '%', dt('kHbnc'), dt('kNewborns') + ': ' + k.newborns, 'newborn') +
    kpi(k.fpPostpartum == null ? '—' : k.fpPostpartum + '%', dt('kFpPostpartum'), dt('kFpOverdue', { n: k.fpOverdue }), '', k.fpOverdue ? 'alert' : '') +
    kpi(k.underweight == null ? '—' : k.underweight + '%', dt('kUnder5'), dt('kUnder5Sub', { n: k.severeUnderweight, w: k.weighedMonth ?? '—' }), '', k.severeUnderweight ? 'alert' : '') +
    kpi(k.awaitingReview, dt('kAwaiting'), '', '') +
    kpi(k.openTasks, dt('kTasks'), dt('kOverdue', { n: k.overdueTasks }), '', k.overdueTasks ? 'alert' : '') +
    kpi(k.referralsReached, dt('kReferrals'), dt('kReferralsSub', { n: k.referralsOpen }), '') +
    '</div>';

  const villageBars = a.byVillage
    .map(
      (v) =>
        '<div class="hbar-row"><span class="hbar-label">' +
        escape(v.village) +
        '</span>' +
        drill(
          'village',
          v.village,
          '<span class="hbar"><i class="seg-urgent" style="width:' +
            (v.urgent / maxVillage) * 100 +
            '%"></i><i class="seg-review" style="width:' +
            (v.review / maxVillage) * 100 +
            '%"></i></span><b>' +
            (v.urgent + v.review) +
            '</b>',
          v.village + ': ' + v.urgent + ' ' + dt('sevUrgent') + ', ' + v.review + ' ' + dt('sevReview') + ' / ' + v.total,
          'hbar-btn',
        ) +
        '</div>',
    )
    .join('');
  const groupBars = a.byGroup
    .map(
      (g) =>
        '<div class="hbar-row"><span class="hbar-label">' +
        escape(dt('g' + g.group)) +
        '</span>' +
        drill(
          'group',
          g.group,
          '<span class="hbar"><i class="seg-one" style="width:' + (g.count / maxGroup) * 100 + '%"></i></span><b>' + g.count + '</b>',
          dt('g' + g.group) + ': ' + g.count,
          'hbar-btn',
        ) +
        '</div>',
    )
    .join('');
  const columns = a.weekly
    .map(
      (w) =>
        '<div class="col pt" tabindex="0" data-tip="' +
        escape(dayText(w.end) + ': ' + w.visits + ' · ' + w.flagged + ' ' + dt('flagged')) +
        '"><span class="col-bar" style="height:' +
        (w.visits / maxWeek) * 100 +
        '%"><i style="height:' +
        (w.visits ? (w.flagged / w.visits) * 100 : 0) +
        '%"></i></span><b>' +
        w.visits +
        '</b><small>' +
        escape(dayText(w.end)) +
        '</small></div>',
    )
    .join('');
  const table =
    '<div class="table-wrap"><table class="perf"><thead><tr>' +
    ['thWorker', 'thWomen', 'thVisits', 'thHigh', 'thMissed', 'thOverdue'].map((h) => '<th>' + escape(dt(h)) + '</th>').join('') +
    '</tr></thead><tbody>' +
    a.workers
      .map(
        (w) =>
          '<tr><th>' +
          drill('worker', w.worker, escape(w.worker), w.worker, 'link') +
          '</th><td>' +
          w.women +
          '</td><td>' +
          w.visits30 +
          '</td><td class="' +
          (w.highRisk ? 'alert' : '') +
          '">' +
          w.highRisk +
          '</td><td class="' +
          (w.ancMissed ? 'alert' : '') +
          '">' +
          w.ancMissed +
          '</td><td class="' +
          (w.overdueTasks ? 'alert' : '') +
          '">' +
          w.overdueTasks +
          '</td></tr>',
      )
      .join('') +
    '</tbody></table></div>';

  let drillList = '';
  if (state.anDrill) {
    const list = drillDown(a, state.anDrill);
    const what =
      state.anDrill.kind === 'group'
        ? dt('g' + state.anDrill.value)
        : state.anDrill.value || dt({ highRisk: 'kHighRisk', ancMissed: 'ancMissed', anaemia: 'kAnaemia' }[state.anDrill.kind] || 'women', { n: '' });
    drillList =
      '<section class="panel drill-panel" id="drillPanel"><div class="panel-head"><h2>' +
      escape(dt('drillTitle', { n: list.length, what })) +
      '</h2>' +
      action('clearDrill', dt('clear'), 'close', 'rowlink') +
      '</div>' +
      (list.length
        ? list
            .map((w) => {
              const p = person(w.id);
              return (
                '<button class="visitrow" data-act="mother" data-id="' +
                escape(w.id) +
                '"><span class="grow"><strong>' +
                escape(label(p)) +
                '</strong><small>' +
                escape(p.village + ' · ' + p.worker) +
                '</small></span>' +
                severityChip(w.severity) +
                icon('chev') +
                '</button>'
              );
            })
            .join('')
        : '<p class="empty">—</p>') +
      '</section>';
  }

  return (
    '<div class="filters an-filters">' +
    workerSelect +
    '</div>' +
    kpis +
    '<p class="sub hint">' +
    escape(dt('tapBar')) +
    '</p>' +
    drillList +
    '<div class="an-grid"><section class="panel"><div class="panel-head"><h2>' +
    escape(dt('byVillage')) +
    '</h2></div><p class="legend"><span><i class="seg-urgent"></i>' +
    escape(dt('sevUrgent')) +
    '</span><span><i class="seg-review"></i>' +
    escape(dt('sevReview')) +
    '</span></p>' +
    villageBars +
    '</section><section class="panel"><div class="panel-head"><h2>' +
    escape(dt('byGroup')) +
    '</h2></div>' +
    groupBars +
    '</section></div><section class="panel"><div class="panel-head"><h2>' +
    escape(dt('weekly')) +
    '</h2><small class="sub">' +
    escape(dt('weeklySub')) +
    '</small></div><div class="cols">' +
    columns +
    '</div></section><section class="panel"><div class="panel-head"><h2>' +
    escape(dt('workersTable')) +
    '</h2></div>' +
    table +
    '</section>' +
    stockTable()
  );
}

// Each ASHA's supplies: what is left, with low and empty stock marked.
function stockTable() {
  const items = Object.keys(stockItems);
  const shown = state.anWorker ? [state.anWorker] : workers;
  return (
    '<section class="panel"><div class="panel-head"><h2>' +
    escape(dt('stockByAsha')) +
    '</h2></div><div class="table-wrap"><table class="perf"><thead><tr><th>' +
    escape(dt('thWorker')) +
    '</th>' +
    items.map((i) => '<th>' + escape(dt('stock_' + i)) + '</th>').join('') +
    '</tr></thead><tbody>' +
    shown
      .map((w) => {
        const rows = stockStatus(state.stock || [], w);
        return (
          '<tr><th>' +
          escape(w) +
          '</th>' +
          rows
            .map(
              (r) =>
                '<td class="' +
                (r.low ? 'alert' : '') +
                '" title="' +
                escape(r.daysLeft != null ? dt('daysLeft', { n: r.daysLeft }) : dt('noUse')) +
                '">' +
                r.balance +
                (r.out ? ' · ' + escape(dt('outStock')) : r.low ? ' · ' + escape(dt('lowStock')) : '') +
                '</td>',
            )
            .join('') +
          '</tr>'
        );
      })
      .join('') +
    '</tbody></table></div></section>'
  );
}
