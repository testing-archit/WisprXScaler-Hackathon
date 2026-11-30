import { state, ui, escape, label, person, when, dayText, action } from '../state.mjs';
import { households, reasons, workers } from '../register.mjs';
import { findFlags, highestSeverity, ruleLabel } from '../rules.config.mjs';
import { trendFindings, trendSeverity, trendSource } from '../trends.mjs';
import { ancSchedule, gestationAt, eddFrom, trimester, daysBetween } from '../pregnancy.mjs';
import { depthText } from '../i18n/depth.mjs';
import { careText } from '../i18n/care.mjs';
import { icon } from '../icons.mjs';
import { speak } from '../audio.mjs';
import { recordedBy } from './home.mjs';
import { lineChart } from './chart.mjs';
import { hbncSchedule, babyAgeDays } from '../hbnc.mjs';
import { counselLog } from './counsel.mjs';
import { fpSection } from './fp.mjs';
import { cbacSection } from './cbac.mjs';
import { childrenSection } from './growth.mjs';

const dt = (key, values) => depthText(state.language, key, values);
const rank = { urgent: 0, review: 1, watch: 2 };
const worst = (...levels) => levels.filter(Boolean).sort((a, b) => rank[a] - rank[b])[0] || null;
const isoDay = (d = new Date()) => new Date(d).toISOString().slice(0, 10);

export function visitsOf(id) {
  return state.visits.filter((v) => v.person === id).sort((a, b) => a.at.localeCompare(b.at));
}

// Everything the profile and the women list need about one woman, computed once.
export function motherSummary(h, now = new Date()) {
  const visits = visitsOf(h.id);
  const latest = visits.at(-1) || null;
  const delivered = h.delivered || visits.some((v) => v.type === 'pnc');
  const g = h.lmp && !delivered ? gestationAt(h.lmp, now) : null;
  const findings = trendFindings(visits, h, now);
  const flags = latest ? findFlags(latest) : [];
  const schedule = h.lmp && !delivered ? ancSchedule(h.lmp, visits, now) : [];
  const hbnc = h.birthDate ? hbncSchedule(h.birthDate, visits, now) : [];
  const babyDays = h.birthDate ? babyAgeDays(h.birthDate, now) : null;
  return {
    h,
    visits,
    latest,
    delivered,
    gestation: g,
    edd: h.edd || (h.lmp ? eddFrom(h.lmp) : null),
    findings,
    flags,
    schedule,
    hbnc,
    babyDays,
    severity: worst(latest ? highestSeverity(latest) : null, trendSeverity(findings)),
  };
}

export const severityChip = (level) =>
  '<span class="sev sev-' +
  (level || 'ok') +
  '">' +
  escape(dt({ urgent: 'sevUrgent', review: 'sevReview', watch: 'sevWatch' }[level] || 'sevOk')) +
  '</span>';

function weekText(s) {
  if (s.delivered)
    return s.babyDays != null
      ? dt('babyDays', { n: s.babyDays }) + ' · HBNC ' + s.hbnc.filter((c) => c.status === 'done').length + '/6'
      : dt('delivered');
  if (!s.gestation) return dt('noLmpShort');
  return dt('weeksPregnant', { w: s.gestation.weeks, d: s.gestation.days });
}

// ---------- Women list (in the visit register) ----------
export function womenList() {
  const mine =
    state.page === 'supervisor'
      ? households
      : households.filter((h) => h.worker === (state.worker || workers[0]) && !h.legacy);
  const needle = (state.search || '').trim().toLowerCase();
  const rows = mine
    .filter((h) => !needle || [h.name, h.hi, h.native, h.village].join(' ').toLowerCase().includes(needle))
    .map((h) => motherSummary(h))
    .sort(
      (a, b) =>
        (rank[a.severity] ?? 3) - (rank[b.severity] ?? 3) ||
        (b.gestation?.weeks ?? -1) - (a.gestation?.weeks ?? -1) ||
        a.h.name.localeCompare(b.h.name),
    );
  if (!rows.length) return '<p class="empty">' + ui('noVisitsMatchThisView') + '</p>';
  return rows
    .map((s) => {
      const done = s.schedule.filter((c) => c.status === 'done').length;
      const missed = s.schedule.filter((c) => c.status === 'missed').length;
      const top = s.findings[0] ? dt(s.findings[0].id, s.findings[0].values) : s.flags[0] ? ruleLabel(s.flags[0].id, state.language) || ruleLabel(s.flags[0].id, 'en') : '';
      return (
        '<button class="visitrow woman-row" data-act="mother" data-id="' +
        escape(s.h.id) +
        '"><span class="grow"><strong>' +
        escape(label(s.h)) +
        '</strong><small>' +
        escape(s.h.village + ' · ' + weekText(s)) +
        (s.schedule.length ? ' · ANC ' + done + '/4' + (missed ? ' · ' + dt('missed') + ' ' + missed : '') : '') +
        '</small>' +
        (top ? '<small class="woman-why">' + escape(top) + '</small>' : '') +
        '</span>' +
        severityChip(s.severity) +
        icon('chev') +
        '</button>'
      );
    })
    .join('');
}

// ---------- Profile page ----------
function newbornCard(s) {
  const h = s.h;
  const steps = s.hbnc
    .map(
      (c) =>
        '<li class="anc-step ' +
        c.status +
        '"><span class="anc-dot">' +
        (c.status === 'done' ? icon('check') : c.day) +
        '</span><div><strong>' +
        escape(dt('hbncDay', { n: c.day })) +
        '</strong><small>' +
        escape(dayText(c.date)) +
        '</small></div><em>' +
        escape(dt(c.status)) +
        (c.atDay != null ? ' · ' + escape(dt('atDay', { n: c.atDay })) : '') +
        '</em></li>',
    )
    .join('');
  const weights = s.visits
    .filter((v) => v.type === 'pnc' && Number.isFinite(v.extra?.babyWeight))
    .map((v) => ({ x: babyAgeDays(h.birthDate, v.at) ?? 0, y: v.extra.babyWeight, at: dayText(isoDay(v.at)) }));
  if (Number.isFinite(h.birthWeight)) weights.unshift({ x: 0, y: h.birthWeight, at: dayText(h.birthDate) });
  return (
    '<section class="panel preg-card"><div class="preg-head"><div><p class="preg-week">' +
    escape(dt('newbornCard', { n: s.babyDays })) +
    '</p><p class="sub">' +
    escape(dt('bornOn', { date: dayText(h.birthDate), bw: h.birthWeight ?? '—' })) +
    '</p></div>' +
    severityChip(s.severity) +
    '</div></section><section class="panel"><div class="panel-head"><h2>' +
    dt('hbncSchedule') +
    '</h2></div><ol class="anc-steps hbnc-steps">' +
    steps +
    '</ol>' +
    (weights.length >= 2
      ? '<figure class="trend-chart">' +
        '<figcaption>' +
        escape(dt('babyWeightChart')) +
        '</figcaption>' +
        lineChart([{ name: dt('babyWeightChart'), color: 'var(--rose-600)', points: weights }], {
          min: Math.floor(Math.min(...weights.map((w) => w.y)) * 10 - 3) / 10,
          max: Math.ceil(Math.max(...weights.map((w) => w.y)) * 10 + 3) / 10,
          limits: Number.isFinite(h.birthWeight)
            ? [
                { y: h.birthWeight, label: dt('birthLine') },
                { y: Math.round(h.birthWeight * 0.9 * 100) / 100, label: '−10%' },
              ]
            : [],
          unit: 'kg',
          xLabel: dt('dayAxis'),
        }) +
        '</figure>'
      : '') +
    '</section>'
  );
}

function pregnancyCard(s) {
  if (s.delivered && s.h.birthDate) return newbornCard(s);
  if (s.delivered)
    return '<section class="panel preg-card"><h2>' + dt('delivered') + '</h2></section>';
  if (!s.gestation)
    return (
      '<section class="panel preg-card"><h2>' +
      dt('noLmpShort') +
      '</h2><p class="sub">' +
      dt('noLmpWhy') +
      '</p></section>'
    );
  const w = s.gestation.weeks;
  const days = s.edd ? daysBetween(new Date(), s.edd + 'T00:00:00Z') : null;
  const pct = Math.min(100, (s.gestation.total / 280) * 100);
  const marks = s.schedule
    .map(
      (c) =>
        '<i class="anc-mark ' +
        c.status +
        '" style="left:' +
        ((c.fromWeek * 7) / 280) * 100 +
        '%;width:' +
        (((Math.min(c.toWeek, 40) - c.fromWeek + 1) * 7) / 280) * 100 +
        '%" title="' +
        escape(dt('ancN', { n: c.n }) + ' · ' + dt(c.status)) +
        '"></i>',
    )
    .join('');
  return (
    '<section class="panel preg-card"><div class="preg-head"><div><p class="preg-week">' +
    escape(dt('weeksPregnant', { w, d: s.gestation.days })) +
    '</p><p class="sub">' +
    escape(dt('trimesterN', { n: trimester(w) })) +
    (s.edd
      ? ' · ' +
        escape(
          days >= 0
            ? dt('eddIn', { date: dayText(s.edd), days })
            : dt('eddPassed', { date: dayText(s.edd), days: -days }),
        )
      : '') +
    '</p></div>' +
    severityChip(s.severity) +
    '</div><div class="preg-bar" role="img" aria-label="' +
    escape(dt('weeksPregnant', { w, d: s.gestation.days }) + ' / 40') +
    '">' +
    marks +
    '<b style="width:' +
    pct +
    '%"></b></div><div class="preg-scale"><span>0</span><span>13</span><span>28</span><span>40</span></div></section>'
  );
}

function riskSection(s) {
  const latestFlags = s.flags
    .map(
      (r) =>
        '<li class="finding lvl-' +
        r.severity +
        '"><div><strong>' +
        escape(ruleLabel(r.id, state.language) || ruleLabel(r.id, 'en')) +
        '</strong><small>' +
        escape(when(s.latest.at)) +
        '</small></div>' +
        severityChip(r.severity) +
        '</li>',
    )
    .join('');
  const trends = s.findings
    .map((f) => {
      const evidence = f.evidence
        .map((id) => s.visits.find((v) => v.id === id))
        .filter(Boolean)
        .map((v) => dayText(isoDay(v.at)))
        .join(' → ');
      return (
        '<li class="finding lvl-' +
        f.severity +
        '"><div><strong>' +
        escape(dt(f.id, f.values)) +
        '</strong><p>' +
        escape(dt(f.id + 'Why', f.values)) +
        '</p>' +
        (evidence ? '<small>' + escape(evidence) + '</small>' : '') +
        '</div>' +
        severityChip(f.severity) +
        '</li>'
      );
    })
    .join('');
  return (
    '<section class="panel"><div class="panel-head"><h2>' +
    dt('riskNow') +
    '</h2></div>' +
    (latestFlags ? '<ul class="findings">' + latestFlags + '</ul>' : '<p class="sub">' + dt('noRisk') + '</p>') +
    '<h3 class="sub-head">' +
    dt('acrossVisits') +
    '</h3>' +
    (trends ? '<ul class="findings">' + trends + '</ul>' : '<p class="sub">' + dt('nothingAcross') + '</p>') +
    '<p class="source">' +
    escape(trendSource) +
    '</p></section>'
  );
}

function scheduleSection(s) {
  if (!s.schedule.length) return '';
  return (
    '<section class="panel"><div class="panel-head"><h2>' +
    dt('ancSchedule') +
    '</h2></div><ol class="anc-steps">' +
    s.schedule
      .map(
        (c) =>
          '<li class="anc-step ' +
          c.status +
          '"><span class="anc-dot">' +
          (c.status === 'done' ? icon('check') : c.n) +
          '</span><div><strong>' +
          escape(dt('ancN', { n: c.n })) +
          '</strong><small>' +
          escape(dt('ancWindow', { from: c.fromWeek, to: Math.min(c.toWeek, 40) })) +
          ' · ' +
          escape(dayText(c.from) + ' – ' + dayText(c.to)) +
          '</small></div><em>' +
          escape(dt(c.status)) +
          (c.week != null ? ' · ' + escape(dt('atWeek', { n: c.week })) : '') +
          '</em></li>',
      )
      .join('') +
    '</ol></section>'
  );
}

function trendCharts(s) {
  const anc = s.visits.filter((v) => (v.type || 'anc') === 'anc');
  const x = (v) => (s.h.lmp ? gestationAt(s.h.lmp, v.at)?.weeks ?? 0 : daysBetween(anc[0].at, v.at) / 7);
  const xLabel = dt('weekAxis');
  const pts = (key) =>
    anc.filter((v) => Number.isFinite(v[key])).map((v) => ({ x: x(v), y: v[key], at: dayText(isoDay(v.at)) }));
  const bpUpper = pts('systolic'),
    bpLower = pts('diastolic'),
    hb = pts('hb'),
    weight = pts('weight');
  const chart = (title, series, opts) =>
    '<figure class="trend-chart"><figcaption>' +
    escape(title) +
    '</figcaption>' +
    (series.some((sr) => sr.points.length >= 2)
      ? lineChart(series, { ...opts, xLabel })
      : '<p class="sub">' + dt('notEnough') + '</p>') +
    '</figure>';
  return (
    '<section class="panel"><div class="panel-head"><h2>' +
    dt('trends') +
    '</h2></div><div class="trend-grid">' +
    chart(
      dt('bpChart'),
      [
        { name: dt('upper'), color: 'var(--rose-600)', points: bpUpper },
        { name: dt('lower'), color: 'var(--sky-700)', points: bpLower },
      ],
      { min: 50, max: 170, limits: [{ y: 140, label: '140' }, { y: 90, label: '90' }], unit: 'mmHg' },
    ) +
    chart(dt('hbChart'), [{ name: 'Hb', color: 'var(--rose-600)', points: hb }], {
      min: 5,
      max: 14,
      limits: [{ y: 11, label: '11' }, { y: 7, label: '7' }],
      unit: 'g/dL',
    }) +
    chart(dt('weightChart'), [{ name: dt('weightChart'), color: 'var(--rose-600)', points: weight }], {
      unit: 'kg',
    }) +
    '</div></section>'
  );
}

function timeline(s) {
  const events = [];
  if (s.h.at) events.push({ at: s.h.at, icon: 'heart', title: dt('registered') });
  for (const v of s.visits) {
    const kind = v.type === 'pnc' ? 'pncVisit' : v.type === 'immunisation' ? 'immVisit' : 'ancVisit';
    const values = [
      v.systolic != null ? 'BP ' + v.systolic + '/' + v.diastolic : '',
      Number.isFinite(v.hb) ? 'Hb ' + v.hb : '',
      Number.isFinite(v.weight) ? v.weight + ' kg' : '',
      v.iron === false ? ui('notTaking') + ' · ' + ui('ironTablets') : '',
    ].filter(Boolean);
    const flags = reasons(v);
    events.push({
      at: v.at,
      icon: flags.length ? 'flag' : 'book',
      title: dt(kind) + (s.h.lmp && v.type !== 'pnc' ? ' · ' + dt('atWeek', { n: gestationAt(s.h.lmp, v.at)?.weeks ?? '—' }) : ''),
      body: values.join(' · '),
      tag: flags.length ? flags.map((k) => ruleLabel(k, state.language) || ruleLabel(k, 'en')).join(', ') : '',
      id: v.id,
      level: flags.length ? highestSeverity(v) : '',
      note: [
        flags.length && v.reviewed ? dt('reviewedBy') : '',
        v.referral ? dt('referral') + ': ' + ui(v.referral) : '',
        recordedBy(v),
      ]
        .filter(Boolean)
        .join(' · '),
    });
    if (v.followUp)
      events.push({ at: v.followUp.assignedAt, icon: 'cal', title: dt('taskAssigned'), body: v.followUp.action + ' · ' + dayText(v.followUp.due) });
    if (v.followUp?.completedAt)
      events.push({ at: v.followUp.completedAt, icon: 'check', title: dt('taskDoneEvent'), body: v.followUp.action });
  }
  const given = Object.values(counselLog(s.h.id)).sort();
  if (given.length) events.push({ at: given.at(-1), icon: 'heart', title: dt('counselGiven') + ' · ' + given.length });
  events.sort((a, b) => b.at.localeCompare(a.at));
  return (
    '<section class="panel"><div class="panel-head"><h2>' +
    dt('timeline') +
    '</h2></div><ol class="timeline">' +
    events
      .map(
        (e) =>
          '<li class="' +
          (e.level ? 'lvl-' + e.level : '') +
          '"><span class="tl-icon">' +
          icon(e.icon) +
          '</span><div>' +
          (e.id ? '<button class="tl-title" data-act="detail" data-id="' + escape(e.id) + '">' : '<p class="tl-title">') +
          '<strong>' +
          escape(e.title) +
          '</strong><time>' +
          escape(when(e.at)) +
          '</time>' +
          (e.id ? '</button>' : '</p>') +
          (e.body ? '<p>' + escape(e.body) + '</p>' : '') +
          (e.tag ? '<p class="tl-tag">' + escape(e.tag) + '</p>' : '') +
          (e.note ? '<small>' + escape(e.note) + '</small>' : '') +
          '</div></li>',
      )
      .join('') +
    '</ol></section>'
  );
}

export function motherPage() {
  const h = person(state.activeMother);
  if (!h) return '<p class="empty">' + ui('noVisitsMatchThisView') + '</p>';
  const s = motherSummary(h);
  const facts = [
    h.age != null ? dt('ageYears', { n: h.age }) : '',
    h.previous != null ? dt('gravida', { n: h.previous + 1 }) : '',
    h.caesarean ? dt('prevCs') : '',
    h.stillbirth ? dt('prevStill') : '',
    h.miscarriage ? dt('prevMisc') : '',
    h.partner || '',
  ].filter(Boolean);
  return (
    '<button class="rowlink back-link" data-act="visits" data-view="women">' +
    icon('arrow') +
    dt('backToList') +
    '</button><div class="heading"><div><p class="date">' +
    escape(dt('profile')) +
    '</p><h1>' +
    escape(label(h)) +
    '</h1><p class="sub">' +
    escape([h.village, h.worker, s.latest ? dt('lastVisit', { date: dayText(isoDay(s.latest.at)) }) : dt('noVisitYet')].join(' · ')) +
    '</p>' +
    (facts.length ? '<p class="facts">' + facts.map((f) => '<span>' + escape(f) + '</span>').join('') + '</p>' : '') +
    '</div></div><div class="actions profile-actions">' +
    action('recordFor', dt('recordForHer'), 'mic', 'primary') +
    action('interviewFor', dt('ivStartFor'), 'book') +
    '<button type="button" class="secondary" data-act="counsel" data-id="' + escape(h.id) + '">' + escape(dt('counsel')) + '</button>' +
    action('readProfile', dt('readProfile'), 'sound') +
    (s.latest && reasons(s.latest).length ? action('alertAnm', careText(state.language, 'alertAnm'), 'team') : '') +
    (h.phone ? '<a class="secondary" href="tel:' + escape(h.phone) + '">' + icon('team') + escape(h.phone) + '</a>' : '') +
    '</div>' +
    pregnancyCard(s) +
    riskSection(s) +
    scheduleSection(s) +
    fpSection(h) +
    cbacSection(h) +
    childrenSection(h.id) +
    trendCharts(s) +
    timeline(s)
  );
}

export function profileSpeech(id, lang = state.dictation) {
  const h = person(id);
  const s = motherSummary(h);
  const t = (key, values) => depthText(lang, key, values);
  const concerns = [
    ...s.flags.map((r) => ruleLabel(r.id, lang) || ruleLabel(r.id, 'en')),
    ...s.findings.map((f) => t(f.id, f.values)),
  ];
  return t('profileSpoken', {
    name: label(h),
    village: h.village,
    week: s.delivered ? t('delivered') : s.gestation ? t('weeksPregnant', { w: s.gestation.weeks, d: s.gestation.days }) : t('noLmpShort'),
    edd: s.edd && !s.delivered ? t('eddIn', { date: s.edd, days: Math.max(0, daysBetween(new Date(), s.edd + 'T00:00:00Z')) }) : '',
    anc: s.schedule.length ? t('ancSpoken', { done: s.schedule.filter((c) => c.status === 'done').length }) : '',
    risk: concerns.length ? t('risksSpoken', { list: concerns.join(', ') }) : t('noRiskSpoken'),
  });
}

export function readProfile() {
  speak(profileSpeech(state.activeMother), state.dictation);
}

export function openMother(id) {
  state.activeMother = id;
  state.page = 'mother';
}

