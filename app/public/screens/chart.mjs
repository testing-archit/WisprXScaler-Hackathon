import { escape, state } from '../state.mjs';
import { depthText } from '../i18n/depth.mjs';

// A small line chart in inline SVG: 2px lines, ringed points, dashed clinical
// limits, the latest value labelled, a hover/focus tooltip on every point and a
// table of the same values. One y-axis per chart.
const W = 340,
  H = 176,
  L = 36,
  R = 30,
  T = 12,
  B = 30;

const nice = (n) => Math.round(n * 10) / 10;

export function lineChart(series, { min, max, limits = [], unit = '', xLabel = '' } = {}) {
  const all = series.flatMap((s) => s.points);
  const ys = [...all.map((p) => p.y), ...limits.map((l) => l.y)];
  const lo = min ?? Math.floor(Math.min(...ys) - 2);
  const hi = max ?? Math.ceil(Math.max(...ys) + 2);
  const xs = all.map((p) => p.x);
  let x0 = Math.min(...xs),
    x1 = Math.max(...xs);
  if (x1 - x0 < 4) {
    x0 -= 2;
    x1 += 2;
  }
  const sx = (x) => L + ((x - x0) / (x1 - x0)) * (W - L - R);
  const sy = (y) => T + (1 - (Math.min(hi, Math.max(lo, y)) - lo) / (hi - lo)) * (H - T - B);
  const ticks = [lo, lo + (hi - lo) / 2, hi].map(nice);
  const grid = ticks
    .map(
      (t) =>
        '<line class="grid" x1="' + L + '" x2="' + (W - R) + '" y1="' + sy(t) + '" y2="' + sy(t) + '"/>' +
        '<text class="axis" x="' + (L - 6) + '" y="' + (sy(t) + 4) + '" text-anchor="end">' + t + '</text>',
    )
    .join('');
  // Label each reading's x when there are few and they are well apart;
  // otherwise whole-number steps, at most seven, so labels never collide.
  const unique = [...new Set(xs)].sort((a, b) => a - b);
  const apart = unique.every((x, i) => !i || x - unique[i - 1] >= (x1 - x0) / 7);
  let tickXs = unique;
  if (unique.length > 7 || !apart) {
    const step = Math.max(1, Math.ceil((x1 - x0) / 6));
    tickXs = [];
    for (let x = Math.ceil(x0); x <= x1; x += step) tickXs.push(x);
  }
  const xTicks = tickXs
    .map((x) => '<text class="axis" x="' + sx(x) + '" y="' + (H - B + 16) + '" text-anchor="middle">' + nice(x) + '</text>')
    .join('');
  const limitLines = limits
    .map(
      (l) =>
        '<line class="limit" x1="' + L + '" x2="' + (W - R) + '" y1="' + sy(l.y) + '" y2="' + sy(l.y) + '"/>' +
        '<text class="limit-label" x="' + (W - R + 4) + '" y="' + (sy(l.y) + 4) + '">' + escape(l.label) + '</text>',
    )
    .join('');
  const lines = series
    .filter((s) => s.points.length)
    .map((s) => {
      const pts = [...s.points].sort((a, b) => a.x - b.x);
      const path = pts.map((p, i) => (i ? 'L' : 'M') + sx(p.x) + ' ' + sy(p.y)).join(' ');
      // Reference curves (such as the WHO -2 and -3 SD lines) are dashed, without points.
      if (s.dashed)
        return '<path class="series reference" d="' + path + '" style="stroke:' + s.color + '"/>' +
          '<text class="limit-label" x="' + (sx(pts.at(-1).x) + 4) + '" y="' + (sy(pts.at(-1).y) + 4) + '">' + escape(s.name) + '</text>';
      const last = pts.at(-1);
      const dots = pts
        .map((p) => {
          const tip = s.name + ' · ' + nice(p.x) + ' · ' + p.at + ' · ' + p.y + ' ' + unit;
          return (
            '<g class="pt" tabindex="0" role="img" aria-label="' + escape(tip) + '" data-tip="' + escape(tip) + '">' +
            '<circle class="hit" cx="' + sx(p.x) + '" cy="' + sy(p.y) + '" r="13"/>' +
            '<circle class="dot" cx="' + sx(p.x) + '" cy="' + sy(p.y) + '" r="4" style="fill:' + s.color + '"/>' +
            '</g>'
          );
        })
        .join('');
      return (
        '<path class="series" d="' + path + '" style="stroke:' + s.color + '"/>' +
        dots +
        '<text class="value-label" x="' + (sx(last.x) - 6) + '" y="' + (sy(last.y) - 9) + '" text-anchor="end">' + last.y + '</text>'
      );
    })
    .join('');
  const legend =
    series.length > 1
      ? '<p class="legend">' +
        series.map((s) => '<span><i style="background:' + s.color + '"></i>' + escape(s.name) + '</span>').join('') +
        '</p>'
      : '';
  const rows = [...new Set(xs)]
    .sort((a, b) => a - b)
    .map((x) => {
      const p0 = series[0].points.find((p) => p.x === x);
      return (
        '<tr><td>' + nice(x) + '</td><td>' + escape(p0?.at || '') + '</td>' +
        series.map((s) => '<td>' + (s.points.find((p) => p.x === x)?.y ?? '—') + '</td>').join('') +
        '</tr>'
      );
    })
    .join('');
  return (
    legend +
    '<div class="chart-box"><svg viewBox="0 0 ' + W + ' ' + H + '" class="line-chart" aria-hidden="false">' +
    grid + limitLines + xTicks +
    '<text class="axis axis-title" x="' + (L + (W - L - R) / 2) + '" y="' + (H - 2) + '" text-anchor="middle">' + escape(xLabel) + '</text>' +
    lines +
    '</svg></div><details class="chart-table"><summary>' +
    escape(depthText(state.language, 'showValues')) +
    '</summary><table><thead><tr><th>' + escape(xLabel) + '</th><th></th>' +
    series.map((s) => '<th>' + escape(s.name) + '</th>').join('') +
    '</tr></thead><tbody>' + rows + '</tbody></table></details>'
  );
}

// One shared tooltip for every chart point, on hover and on keyboard focus.
let tip;
function show(target) {
  const g = target.closest?.('.pt');
  if (!g) return;
  tip ||= Object.assign(document.body.appendChild(document.createElement('div')), {
    className: 'chart-tip',
    role: 'status',
  });
  tip.textContent = g.dataset.tip;
  const r = g.getBoundingClientRect();
  tip.style.left = Math.min(window.innerWidth - 12, Math.max(12, r.left + r.width / 2)) + 'px';
  tip.style.top = r.top + window.scrollY - 8 + 'px';
  tip.hidden = false;
}
function hide(e) {
  if (tip && e.target.closest?.('.pt')) tip.hidden = true;
}
if (typeof document !== 'undefined') {
  document.addEventListener('pointerover', (e) => show(e.target));
  document.addEventListener('focusin', (e) => show(e.target));
  document.addEventListener('pointerout', hide);
  document.addEventListener('focusout', hide);
  // A tap opens the drill-down or a profile; a stale tooltip must not stay behind.
  const hideAll = () => tip && (tip.hidden = true);
  document.addEventListener('click', hideAll);
  window.addEventListener('scroll', hideAll, { passive: true });
}
