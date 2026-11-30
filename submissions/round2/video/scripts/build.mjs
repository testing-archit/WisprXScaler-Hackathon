// Builds the HyperFrames film from the edit list below and the recording
// logs, so a new recording (for example with the teammate's voice lines)
// rebuilds the film with its own timings.
// Usage: node build.mjs <en|hinglish>
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const lang = process.argv[2] || 'en';
const film = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../film');
const A = (p) => path.join(film, p);
const read = (p) => JSON.parse(readFileSync(A(p)));
const dur = (p) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', A(p)]).toString());
const narration = JSON.parse(readFileSync(path.join(film, '../narration.json')))[lang];
const r2 = (n) => Math.round(n * 1000) / 1000;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// ---- Recording logs: every heard line and app sound with its time in the footage.
function sounds(device) {
  const log = read(`assets/footage/${device}-log.json`);
  const out = [];
  for (const l of log) {
    if (l.what === 'clip' && l.name.endsWith('.wav')) out.push({ v: l.t, src: `assets/audio/voice/${l.name}`, key: l.name.replace('.wav', ''), kind: 'heard' });
    if (l.what === 'app') {
      const key = l.file.replace('.audio', '');
      out.push({ v: l.t - (l.offset || 0), src: `assets/audio/app/${key}.wav`, key, kind: 'app' });
    }
  }
  for (const s of out) s.len = dur(s.src);
  return { log, sounds: out };
}
const phone = sounds('phone');
const desk = sounds('desk');
const at = (dev, what, label) => {
  const l = dev.log.find((x) => x.what === what && (x.label === label || x.name === label || x.act === label));
  if (!l) throw new Error(`no ${what} ${label}`);
  return l.t;
};
const appAt = (dev, key) => dev.sounds.find((s) => s.key === key).v;
const heardAt = (dev, key) => dev.sounds.find((s) => s.key === key).v;

// ---- Captions for what is heard: Devanagari as spoken, with an English gloss.
const lines = {
  '01-plan': ['Sunita', 'आज का प्लान बताओ।', 'Tell me today’s plan.'],
  '02-visit': ['Sunita', 'रेखा देवी, सातवाँ महीना, बीपी एक सौ तीस बाई नब्बे, पैरों में सूजन, आयरन की गोली नहीं ले रही।', 'Rekha Devi, seventh month, BP 130 by 90, swollen feet, not taking iron tablets.'],
  '03-correction': ['Sunita', 'नहीं, बीपी एक सौ चालीस बाई नब्बे।', 'No — BP 140 by 90.'],
  '04-haan': ['Sunita', 'हाँ।', 'Yes.'],
  '05-member': ['Sunita', 'रेखा के पति रमेश, उम्र अड़तालीस साल, जोड़ो।', 'Add Rekha’s husband Ramesh, age 48.'],
  '06-haan': ['Sunita', 'हाँ, सही है।', 'Yes, that’s right.'],
  '07-cbac': ['Sunita', 'रमेश सीबैक: कमर एक सौ दो, रोज़ बीड़ी पीते हैं, शराब नहीं, कसरत नहीं, परिवार में शुगर है।', 'Ramesh, CBAC: waist 102, smokes bidi daily, no alcohol, no exercise, diabetes in the family.'],
  '08-haan': ['Sunita', 'हाँ जी।', 'Yes.'],
  '10-report': ['Anita, ANM', 'आज की रिपोर्ट सुनाओ।', 'Read me today’s report.'],
  'app-001': ['ASHA Saathi', 'नमस्ते सुनीता। आज का प्लान: एक नवजात विज़िट, रानी देवी…', 'Namaste Sunita. Today’s plan: one newborn visit, Rani Devi…'],
  'app-002': ['ASHA Saathi', 'तुरंत 108 पर कॉल करें।', 'Call 108 now: raised BP with swelling.'],
  'app-003': ['ASHA Saathi', 'रेखा देवी जी की विज़िट सुनिए।', 'Here is Rekha Devi’s visit.'],
  'app-004': ['ASHA Saathi', 'उम्र 18 साल है।', 'Age 18.'],
  'app-005': ['ASHA Saathi', 'सातवाँ महीना चल रहा है।', 'Seventh month.'],
  'app-006': ['ASHA Saathi', 'बीपी 130 बाई 90 है, जो ज़्यादा है।', 'BP is 130 by 90 — that is high.'],
  'app-009': ['ASHA Saathi', 'बीपी 140 बाई 90 है, जो ज़्यादा है।', 'BP is 140 by 90 — that is high.'],
  'app-011': ['ASHA Saathi', 'विज़िट दर्ज और सिंक हो गई।', 'Visit recorded and synced.'],
  'app-012': ['ASHA Saathi', 'रेखा देवी के पति रमेश, 48, को एनसीडी सूची में जोड़ें?', 'Add Rekha Devi’s husband Ramesh, 48, to the NCD list?'],
  'app-013': ['ASHA Saathi', 'स्कोर आठ, चार से ज़्यादा: एनसीडी जाँच पहले कराएँ।', 'Score 8, above 4: screen him first.'],
  'app-014': ['ASHA Saathi', 'Today’s summary for your ASHAs. 1 urgent, awaiting your review: Uma More. 4 more flagged visits… 2 flagged today.', ''],
};

// ---- The edit. Footage times (v) come from the logs; holds freeze one frame.
const S = (k) => ({ vo: k, len: dur(`assets/audio/vo/${lang}-${k}.wav`) });
const P = phone, D = desk;
const edit = [
  { scene: 'hook', len: S('S1').len + S('S2').len + 1.2, vo: [['S1', 0.4], ['S2', S('S1').len + 0.8]] },
  { scene: 'title', len: S('S3').len + 1.0, vo: [['S3', 0.35]] },
  { dev: 'phone', in: at(P, 'click', 'plan') - 0.25, out: appAt(P, 'app-001') + 5.35, label: ['8:00 am', 'Her plan for the day, by voice'] },
  { dev: 'phone', in: at(P, 'click', 'visit') - 0.3, out: at(P, 'quiet', 'urgent read') - 0.6, label: ['11:30 am · Rekha’s house', 'She speaks the visit'], note: [[appAt(P, 'app-002'), 'Raised BP with swelling: the 108 screen opens at once']] },
  { dev: 'phone', hold: at(P, 'click', 'read back') - 0.3, len: S('S5').len + 0.7, vo: [['S5', 0.3]], label: ['Checked before it is saved', 'Every field is read back'], push: { scale: 1.32, origin: '50% 44%' } },
  { dev: 'phone', in: at(P, 'click', 'read back') + 0.1, out: appAt(P, 'app-006') + 2.95, label: ['Checked before it is saved', 'Every field is read back'] },
  { dev: 'phone', in: heardAt(P, '03-correction') - 0.3, out: appAt(P, 'app-009') + 3.95, label: ['One word fixes one field', 'BP 130 → 140, nothing else changes'] },
  { dev: 'phone', in: heardAt(P, '04-haan') - 0.3, out: appAt(P, 'app-011') + 3.4, label: ['Saved only after “haan”', 'Rules, not AI, flag the risk'] },
  { dev: 'desk', in: at(D, 'click', 'supervisor') - 0.2, out: at(D, 'click', 'close') + 0.3, vo: [['S6', 0.4]], label: ['Same day', 'Her ANM sees Rekha flagged'], minLen: S('S6').len + 0.8 },
  { dev: 'phone', hold: at(P, 'click', 'add husband') - 0.4, len: S('S7').len + 0.6, vo: [['S7', 0.3]], label: ['5:30 pm · Same house', 'NCD screening for every adult over 30'], push: { scale: 1.22, origin: '50% 20%' } },
  { dev: 'phone', in: heardAt(P, '05-member') - 0.3, out: heardAt(P, '05-member') + phone.sounds.find((s) => s.key === '05-member').len + 0.6, label: ['5:30 pm · Same house', 'Her husband, added by voice'] },
  { dev: 'phone', in: appAt(P, 'app-012') - 0.3, out: heardAt(P, '06-haan') + 2.6, label: ['5:30 pm · Same house', 'Her husband, added by voice'] },
  { dev: 'phone', in: heardAt(P, '07-cbac') - 0.3, out: heardAt(P, '07-cbac') + phone.sounds.find((s) => s.key === '07-cbac').len + 0.4, label: ['His CBAC checklist', 'Spoken in one sentence, scored by rules'] },
  { dev: 'phone', in: appAt(P, 'app-013') + 14.7, out: at(P, 'quiet', 'cbac saved') + 0.2, label: ['His CBAC checklist', 'Score 8: screen him first'] },
  { dev: 'desk', in: heardAt(D, '10-report') - 0.3, out: heardAt(D, '10-report') + 1.75, label: ['Next morning · ANM', '“Aaj ki report sunao”'] },
  { dev: 'desk', in: appAt(D, 'app-014') - 0.2, out: appAt(D, 'app-014') + 9.3, label: ['Next morning · ANM', 'Her day, read aloud'] },
  { dev: 'desk', in: at(D, 'click', 'register') - 0.1, out: at(D, 'click', 'languages') + 4.0, vo: [['S8', 0.3]], label: ['Ready for the registers', 'RCH and NCD exports · 30 languages'], minLen: S('S8').len + 0.6 },
  { scene: 'impact', len: S('S9').len + 1.3, vo: [['S9', 0.5]] },
  { scene: 'end', len: S('S10').len + 2.4, vo: [['S10', 0.6]] },
];

// Lay the edit out on the film's clock.
let t = 0;
for (const e of edit) {
  e.start = r2(t);
  if (e.hold == null && e.in != null) e.len = Math.max(e.out - e.in, e.minLen || 0);
  if (e.minLen && e.in != null && e.out - e.in < e.minLen) e.out = e.in + e.minLen;
  e.len = r2(e.len);
  t += e.len;
}
const total = r2(t);

// ---- Audio: narration, heard lines and app sounds placed by the edit.
const audio = [];
const captions = [];
for (const e of edit) {
  for (const [k, off] of e.vo || []) {
    const src = `assets/audio/vo/${lang}-${k}.wav`;
    audio.push({ id: `vo-${k}`, src, start: r2(e.start + off), len: r2(dur(src)), vol: 1, lane: 2 });
    captions.push({ kind: 'vo', start: r2(e.start + off), len: r2(dur(src)), text: narration[k], beside: e.dev === 'phone' });
  }
  if (e.in == null) continue;
  const dev = e.dev === 'phone' ? phone : desk;
  for (const s of dev.sounds) {
    const s0 = Math.max(s.v, e.in);
    const s1 = Math.min(s.v + s.len, e.out);
    if (s1 - s0 < 0.25) continue;
    const id = `${s.key}-${Math.round(e.start * 10)}`;
    const cut = s.v + s.len > e.out + 0.05;
    audio.push({ id, src: s.src, start: r2(e.start + s0 - e.in), len: r2(s1 - s0), media: r2(s0 - s.v), vol: 1, lane: s.kind === 'heard' ? 3 : 4, fadeOut: cut ? 0.35 : 0 });
    const line = lines[s.key];
    if (line && !captions.some((c) => c.key === s.key && Math.abs(c.start - (e.start + s0 - e.in)) < 1))
      captions.push({ kind: s.kind, key: s.key, start: r2(e.start + s0 - e.in), len: r2(Math.max(s1 - s0, 1.6)), who: line[0], text: line[1], gloss: line[2], side: e.dev === 'phone' });
  }
}
captions.sort((a, b) => a.start - b.start);
// A caption ends when the next one in the same place begins.
for (let i = 0; i < captions.length; i++) {
  const next = captions.slice(i + 1).find((c) => (c.kind === 'vo') === (captions[i].kind === 'vo') && c.side === captions[i].side);
  if (next && captions[i].start + captions[i].len > next.start - 0.05) captions[i].len = r2(next.start - captions[i].start - 0.05);
}

// ---- Still frames for holds.
mkdirSync(A('assets/img/holds'), { recursive: true });
for (const e of edit.filter((x) => x.hold != null)) {
  e.img = `assets/img/holds/${e.dev}-${e.hold.toFixed(2)}.png`;
  if (!existsSync(A(e.img)))
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', String(e.hold), '-i', A(`assets/footage/${e.dev}.mp4`), '-frames:v', '1', A(e.img)]);
}

// ---- Fonts and palette shared by every file.
const fonts = `
@font-face { font-family: 'DM Sans'; src: url('assets/fonts/dm-sans.woff2') format('woff2'); font-weight: 100 1000; }
@font-face { font-family: 'Noto Sans Devanagari'; src: url('assets/fonts/noto-devanagari-500.woff2') format('woff2'); font-weight: 100 900; }`;
const palette = `--ground: #f8f8fc; --ink: #2a2840; --muted: #5e5b6e; --accent: #c8305f; --line: #e3dfee; --graphite: #24222e;`;
const face = `'DM Sans', 'Noto Sans Devanagari', sans-serif`;

// ---- Footage scene: phone and desk shells, the cuts, holds and side labels.
const fs0 = edit.find((e) => e.dev).start;
const fsEnd = edit.filter((e) => e.dev).at(-1);
const footStart = fs0;
const footLen = r2(fsEnd.start + fsEnd.len - fs0);
const local = (x) => r2(x - footStart);
let clips = '';
let tl = '';
let n = 0;
for (const e of edit.filter((x) => x.dev)) {
  n++;
  const s = local(e.start);
  const shell = e.dev === 'phone' ? '#ph-shell' : '#dk-shell';
  const other = e.dev === 'phone' ? '#dk-shell' : '#ph-shell';
  tl += `tl.set('${shell}', { opacity: 1 }, ${s}); tl.set('${other}', { opacity: 0 }, ${s});\n`;
  const box = e.dev === 'phone' ? 'ph-screen' : 'dk-screen';
  if (e.hold != null) {
    clips += `<img id="f-hold-${n}" class="clip media ${box}-media" data-start="${s}" data-duration="${e.len}" data-track-index="1" src="${e.img}" alt="">\n`;
    if (e.push)
      tl += `tl.fromTo('#${e.dev === 'phone' ? 'ph' : 'dk'}-cam', { scale: 1 }, { scale: ${e.push.scale}, transformOrigin: '${e.push.origin}', duration: ${r2(e.len * 0.8)}, ease: 'power2.inOut' }, ${s}); tl.set('#${e.dev === 'phone' ? 'ph' : 'dk'}-cam', { scale: 1 }, ${r2(s + e.len)});\n`;
  } else {
    clips += `<video id="f-cut-${n}" class="clip media ${box}-media" data-start="${s}" data-duration="${e.len}" data-media-start="${r2(e.in)}" data-track-index="1" src="assets/footage/${e.dev}.mp4" muted playsinline></video>\n`;
  }
  if (e.label) {
    const prev = edit[edit.indexOf(e) - 1];
    const same = prev && prev.label && prev.label[0] === e.label[0] && prev.label[1] === e.label[1];
    clips += `<div id="f-lab-${n}" class="clip label ${e.dev}" data-start="${s}" data-duration="${e.len}" data-track-index="2"><div class="lab-in"><p class="when">${esc(e.label[0])}</p><h2>${esc(e.label[1])}</h2></div></div>\n`;
    if (!same) tl += `tl.fromTo('#f-lab-${n} .lab-in', { opacity: 0, x: 24 }, { opacity: 1, x: 0, duration: 0.47, ease: 'power3.out' }, ${r2(s + 0.1)});\n`;
  }
  for (const [v, text] of e.note || []) {
    const ns = r2(s + v - e.in);
    clips += `<div id="f-note-${n}" class="clip note" data-start="${ns}" data-duration="${r2(e.len - (v - e.in))}" data-track-index="3"><p class="note-in">${esc(text)}</p></div>\n`;
    tl += `tl.fromTo('#f-note-${n} .note-in', { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.4, ease: 'power3.out' }, ${r2(ns + 0.05)});\n`;
  }
}
const footage = `<template>
<style>
${fonts}
#root { position: absolute; inset: 0; background: var(--ground); font-family: ${face}; color: var(--ink); ${palette} }
#ph-shell { position: absolute; left: 300px; top: 92px; width: 407px; height: 870px; border-radius: 58px; background: var(--graphite); padding: 14px; box-shadow: 0 24px 48px rgba(42,40,64,.28); opacity: 0; }
#ph-shell::after { content: ''; position: absolute; top: 24px; left: 50%; width: 92px; height: 10px; margin-left: -46px; border-radius: 6px; background: #3a3846; }
.ph-clip { position: absolute; inset: 14px; border-radius: 44px; overflow: hidden; background: #fff; }
#ph-cam, #dk-cam { position: absolute; inset: 0; }
.ph-screen-media { position: absolute; left: 0; top: 0; width: 379px; height: 842px; object-fit: cover; }
#dk-shell { position: absolute; left: 240px; top: 36px; width: 1440px; height: 860px; border-radius: 18px; background: #fff; box-shadow: 0 24px 48px rgba(42,40,64,.22); overflow: hidden; opacity: 0; }
.dk-bar { height: 40px; background: #eceaf3; display: flex; align-items: center; gap: 8px; padding: 0 16px; }
.dk-bar i { width: 12px; height: 12px; border-radius: 50%; background: #d4d0de; display: block; }
.dk-clip { position: absolute; left: 0; top: 40px; width: 1440px; height: 820px; overflow: hidden; }
.dk-screen-media { position: absolute; left: 0; top: 0; width: 1440px; height: 900px; object-fit: cover; object-position: top; }
.label.phone { position: absolute; left: 860px; top: 150px; width: 900px; }
.label.desk { position: absolute; left: 1700px; top: 60px; width: 0; }
.label.desk .lab-in { display: none; }
.when { font-size: 34px; font-weight: 600; color: var(--accent); margin: 0 0 14px; }
.label h2 { font-size: 72px; line-height: 1.08; font-weight: 600; letter-spacing: -0.015em; margin: 0; max-width: 880px; }
.note { position: absolute; left: 860px; top: 420px; width: 860px; }
.note-in { font-size: 36px; line-height: 1.3; font-weight: 500; color: var(--ink); border-left: 6px solid var(--accent); padding: 6px 0 6px 22px; margin: 0; }
</style>
<div id="root" data-composition-id="footage" data-width="1920" data-height="1080">
  <div id="ph-shell"><div class="ph-clip"><div id="ph-cam">${clips.split('\n').filter((c) => c.includes('ph-screen-media')).join('\n')}</div></div></div>
  <div id="dk-shell"><div class="dk-bar"><i></i><i></i><i></i></div><div class="dk-clip"><div id="dk-cam">${clips.split('\n').filter((c) => c.includes('dk-screen-media')).join('\n')}</div></div></div>
  ${clips.split('\n').filter((c) => c && !c.includes('-screen-media')).join('\n  ')}
</div>
<script>
const tl = gsap.timeline({ paused: true });
${tl}
window.__timelines["footage"] = tl;
</script>
</template>`;

// ---- Hook: the paper register, the copying, the wait.
const hookLen = edit[0].len;
const s2 = r2(edit[0].vo[1][1]);
const rows = [
  ['सीता देवी', '5 माह', '118/76', 'ठीक'],
  ['पूजा देवी', '8 माह', '124/80', 'आयरन ली'],
  ['रेखा देवी', '7 माह', '140/90', 'पैरों में सूजन'],
  ['अनीता कुमारी', '4 माह', '110/70', '—'],
  ['रानी देवी', 'नवजात', '—', 'वज़न 2.4'],
];
const hook = `<template>
<style>
${fonts}
#root { position: absolute; inset: 0; background: var(--ground); font-family: ${face}; color: var(--ink); overflow: hidden; ${palette} }
#hk-stamp { position: absolute; left: 120px; top: 70px; font-size: 44px; font-weight: 600; color: var(--accent); }
#hk-page { position: absolute; left: 230px; top: 170px; width: 1460px; height: 800px; background: #fffefa; border-radius: 6px; box-shadow: 0 24px 48px rgba(42,40,64,.22); transform-origin: 50% 50%; }
#hk-page .margin { position: absolute; left: 150px; top: 0; bottom: 0; width: 3px; background: #e2a3b2; }
#hk-page .head { position: absolute; left: 190px; top: 40px; right: 60px; display: grid; grid-template-columns: 1.4fr .8fr .9fr 1.3fr; font-family: 'Noto Sans Devanagari', sans-serif; font-size: 30px; color: #6e6a86; border-bottom: 2px solid #b9c7e4; padding-bottom: 10px; }
.row { position: absolute; left: 190px; right: 60px; height: 112px; display: grid; grid-template-columns: 1.4fr .8fr .9fr 1.3fr; align-items: center; font-family: 'Noto Sans Devanagari', sans-serif; font-size: 44px; color: #23306b; border-bottom: 2px solid #c9d5ee; }
.row span { display: block; }
#hk-ring { position: absolute; overflow: visible; }
#hk-form { position: absolute; left: 1010px; top: 250px; width: 760px; height: 500px; background: #fff; border-radius: 16px; box-shadow: 0 24px 48px rgba(42,40,64,.2); padding: 44px; }
#hk-form h3 { font-size: 34px; margin: 0 0 30px; font-weight: 600; }
.field { display: flex; justify-content: space-between; font-size: 34px; padding: 18px 0; border-bottom: 2px solid var(--line); }
.field b { font-weight: 600; min-width: 220px; text-align: right; }
#hk-cal { position: absolute; left: 1010px; top: 250px; width: 760px; height: 500px; background: #fff; border-radius: 16px; box-shadow: 0 24px 48px rgba(42,40,64,.2); text-align: center; }
#hk-cal .bar { height: 90px; background: var(--accent); border-radius: 16px 16px 0 0; }
#hk-cal .num { font-size: 210px; font-weight: 600; line-height: 1; margin-top: 50px; }
#hk-cal p { font-size: 40px; margin: 18px 0 0; color: var(--muted); }
</style>
<div id="root" data-composition-id="hook" data-width="1920" data-height="1080">
  <p id="hk-stamp" class="clip" data-start="0" data-duration="${hookLen}" data-track-index="1"><span id="hk-stamp-in">8:00 am · Rampur, Bihar</span></p>
  <div id="hk-page" class="clip" data-start="0" data-duration="${hookLen}" data-track-index="1">
    <div class="margin"></div>
    <div class="head" data-layout-ignore><span>नाम</span><span>महीना</span><span>बीपी</span><span>टिप्पणी</span></div>
    ${rows.map((r, i) => `<div class="row" id="hk-row-${i}" style="top:${100 + i * 112}px">${r.map((c, j) => `<span id="hk-c-${i}-${j}">${esc(c)}</span>`).join('')}</div>`).join('\n    ')}
    <svg id="hk-ring" style="left:700px;top:298px" width="290" height="130" viewBox="0 0 290 130"><ellipse id="hk-ring-path" cx="145" cy="65" rx="135" ry="52" fill="none" stroke="#d0243c" stroke-width="7" stroke-linecap="butt" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1" transform="rotate(-4 145 65)"/></svg>
  </div>
  <div id="hk-form" class="clip" data-start="${s2}" data-duration="${r2(hookLen - s2)}" data-track-index="2">
    <div id="hk-form-in"><h3>Re-typed into the portal</h3>
    <div class="field"><span>Name</span><b id="hk-f1">Rekha Devi</b></div>
    <div class="field"><span>Month</span><b id="hk-f2">7</b></div>
    <div class="field"><span>BP</span><b id="hk-f3">140/90</b></div>
    <div class="field"><span>Notes</span><b id="hk-f4">swelling</b></div></div>
  </div>
  <div id="hk-cal" class="clip" data-start="${r2(s2 + 5.6)}" data-duration="${r2(hookLen - s2 - 5.6)}" data-track-index="3">
    <div id="hk-cal-in"><div class="bar"></div><div class="num" id="hk-days">1</div><p>days until the ANM reads it</p></div>
  </div>
</div>
<script>
const tl = gsap.timeline({ paused: true });

tl.fromTo('#hk-page', { rotation: -1.5, scale: 1.08 }, { rotation: -1.5, scale: 1, duration: 3, ease: 'power2.inOut' }, 0);
${rows.map((r, i) => (i < 2 ? '' : `tl.fromTo('#hk-row-${i}', { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 0.9, ease: 'none' }, ${r2(0.4 + (i - 2) * 1.1)});`)).join('\n')}
tl.to('#hk-ring-path', { strokeDashoffset: 0, duration: 0.8, ease: 'power2.inOut' }, 7.6);
tl.to('#hk-page', { scale: 0.56, x: -470, y: 10, duration: 1.0, ease: 'power2.inOut' }, ${r2(s2 - 0.3)});
tl.fromTo('#hk-form-in', { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.47, ease: 'power3.out' }, ${r2(s2 + 0.2)});
${[1, 2, 3, 4].map((k, i) => `tl.fromTo('#hk-f${k}', { clipPath: 'inset(0 0 0 100%)' }, { clipPath: 'inset(0 0 0 0%)', duration: 0.7, ease: 'steps(8)' }, ${r2(s2 + 0.9 + i * 0.9)});`).join('\n')}
tl.fromTo('#hk-cal-in', { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.47, ease: 'power3.out' }, ${r2(s2 + 5.65)});
const days = { d: 1 };
tl.to(days, { d: 21, duration: 3.2, ease: 'power1.in', onUpdate: () => { document.getElementById('hk-days').textContent = Math.round(days.d); } }, ${r2(s2 + 6.2)});
window.__timelines["hook"] = tl;
</script>
</template>`;

// ---- Title.
const titleLen = edit[1].len;
const title = `<template>
<style>
${fonts}
#root { position: absolute; inset: 0; background: var(--ground); font-family: ${face}; color: var(--ink); overflow: hidden; ${palette} }
#tt-phone { position: absolute; left: 300px; top: 92px; width: 407px; height: 870px; border-radius: 58px; background: var(--graphite); padding: 14px; box-shadow: 0 24px 48px rgba(42,40,64,.28); }
#tt-phone img { width: 379px; height: 842px; border-radius: 44px; display: block; object-fit: cover; }
#tt-text { position: absolute; left: 860px; top: 330px; width: 900px; }
#tt-text h1 { font-size: 140px; line-height: 1; font-weight: 600; letter-spacing: -0.03em; margin: 0; }
#tt-text p { font-size: 44px; color: var(--muted); margin: 26px 0 0; font-weight: 500; }
</style>
<div id="root" data-composition-id="title" data-width="1920" data-height="1080">
  <div id="tt-phone-clip" class="clip" data-start="0" data-duration="${titleLen}" data-track-index="1"><div id="tt-phone"><img id="tt-shot" src="assets/img/holds/phone-home.png" alt=""></div></div>
  <div id="tt-text" class="clip" data-start="0" data-duration="${titleLen}" data-track-index="2"><div id="tt-in"><h1>ASHA Saathi</h1><p>Voice-first health records for ASHA workers</p></div></div>
</div>
<script>
const tl = gsap.timeline({ paused: true });
tl.fromTo('#tt-phone', { y: 1000 }, { y: 0, duration: 0.8, ease: 'power3.out' }, 0);
tl.fromTo('#tt-in', { opacity: 0, x: 30 }, { opacity: 1, x: 0, duration: 0.5, ease: 'power3.out' }, 0.45);
window.__timelines["title"] = tl;
</script>
</template>`;
const homeAt = phone.log.find((l) => l.what === 'home').t + 0.05;
execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', String(homeAt), '-i', A('assets/footage/phone.mp4'), '-frames:v', '1', A('assets/img/holds/phone-home.png')]);

// ---- Impact.
const impLen = edit.at(-2).len;
const impact = `<template>
<style>
${fonts}
#root { position: absolute; inset: 0; background: var(--ground); font-family: ${face}; color: var(--ink); overflow: hidden; ${palette} }
#im-num { position: absolute; left: 180px; top: 150px; }
#im-num b { font-size: 190px; font-weight: 600; letter-spacing: -0.04em; line-height: 1; display: block; }
#im-num span { font-size: 46px; font-weight: 500; display: block; margin-top: 10px; }
#im-num small { font-size: 28px; color: var(--muted); display: block; margin-top: 10px; }
#im-pilot { position: absolute; left: 1220px; top: 170px; width: 560px; }
#im-pilot p.k { font-size: 34px; font-weight: 600; color: var(--accent); margin: 0 0 18px; }
.goal { font-size: 46px; line-height: 1.2; font-weight: 500; padding: 22px 0; border-top: 2px solid var(--line); margin: 0; }
#im-wispr { position: absolute; left: 180px; top: 780px; width: 1560px; font-size: 54px; font-weight: 600; border-top: 2px solid var(--line); padding-top: 34px; }
</style>
<div id="root" data-composition-id="impact" data-width="1920" data-height="1080">
  <div id="im-num" class="clip" data-start="0" data-duration="${impLen}" data-track-index="1"><div id="im-num-in"><b id="im-count">10.40 lakh+</b><span>ASHA workers across India</span><small>Government of India, PIB · as of 31 Dec 2025</small></div></div>
  <div id="im-pilot" class="clip" data-start="3.1" data-duration="${r2(impLen - 3.1)}" data-track-index="2"><p class="k" id="im-k">Pilot targets, not yet measured</p><p class="goal" id="im-g1">Every visit recorded in under 2 minutes</p><p class="goal" id="im-g2">Every high-risk case with the ANM within a day</p></div>
  <div id="im-wispr" class="clip" data-start="10.9" data-duration="${r2(impLen - 10.9)}" data-track-index="3"><p id="im-w-in" style="margin:0">Built by voice, too — specs dictated with Wispr Flow</p></div>
</div>
<script>
const tl = gsap.timeline({ paused: true });
tl.fromTo('#im-num-in', { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.6, ease: 'power3.out' }, 0.3);
const n = { v: 0 };
tl.to(n, { v: 10.4, duration: 2.0, ease: 'power2.out', onUpdate: () => { document.getElementById('im-count').textContent = n.v.toFixed(2) + ' lakh+'; } }, 0.3);
tl.fromTo('#im-k', { opacity: 0 }, { opacity: 1, duration: 0.4 }, 3.2);
tl.fromTo('#im-g1', { opacity: 0, x: 24 }, { opacity: 1, x: 0, duration: 0.47, ease: 'power3.out' }, 4.2);
tl.fromTo('#im-g2', { opacity: 0, x: 24 }, { opacity: 1, x: 0, duration: 0.47, ease: 'power3.out' }, 7.6);
tl.fromTo('#im-w-in', { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.47, ease: 'power3.out' }, 10.95);
window.__timelines["impact"] = tl;
</script>
</template>`;

// ---- End card.
const endLen = edit.at(-1).len;
const end = `<template>
<style>
${fonts}
#root { position: absolute; inset: 0; background: var(--ground); font-family: ${face}; color: var(--ink); overflow: hidden; ${palette} }
#en-mark { position: absolute; left: 50%; top: 210px; width: 220px; height: 220px; margin-left: -110px; border-radius: 52px; overflow: hidden; box-shadow: 0 24px 48px rgba(42,40,64,.22); }
#en-mark img { width: 100%; height: 100%; display: block; }
#en-text { position: absolute; left: 0; right: 0; top: 480px; text-align: center; }
#en-text h1 { font-size: 120px; font-weight: 600; letter-spacing: -0.03em; margin: 0; }
#en-text p { font-size: 46px; margin: 20px 0 0; font-weight: 500; }
#en-text small { display: block; font-size: 30px; color: var(--muted); margin-top: 44px; }
</style>
<div id="root" data-composition-id="end" data-width="1920" data-height="1080">
  <div id="en-mark" class="clip" data-start="0" data-duration="${endLen}" data-track-index="1"><img id="en-icon" src="assets/img/icon-512.png" alt=""></div>
  <div id="en-text" data-hold class="clip" data-start="0" data-duration="${endLen}" data-track-index="2"><div id="en-in"><h1>ASHA Saathi</h1><p>${lang === 'en' ? 'She speaks. The register fills itself.' : 'Woh bolti hain, register khud bharta hai.'}</p><small>github.com/testing-archit/WisprXScaler-Hackathon · fictional people and visits</small></div></div>
</div>
<script>
const tl = gsap.timeline({ paused: true });
tl.fromTo('#en-icon', { scale: 0.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.6, ease: 'power3.out' }, 0.1);
tl.fromTo('#en-in', { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.5, ease: 'power3.out' }, 0.5);
window.__timelines["end"] = tl;
</script>
</template>`;

// ---- Captions: narration at the bottom; heard lines beside the phone or under the desk.
let capHtml = '';
let capTl = '';
captions.forEach((c, i) => {
  const id = `cap-${i}`;
  const place = c.kind === 'vo' ? (c.beside ? 'vo beside' : 'vo') : c.side ? 'side' : 'under';
  const body =
    c.kind === 'vo'
      ? `<p class="vo-t">${esc(c.text)}</p>`
      : `<p class="who ${c.kind}">${esc(c.who)}</p><p class="said">${esc(c.text)}</p>${c.gloss ? `<p class="gloss">${esc(c.gloss)}</p>` : ''}`;
  capHtml += `<div id="${id}" class="clip cap ${place}" data-start="${c.start}" data-duration="${c.len}" data-track-index="1"><div class="cap-in">${body}</div></div>\n`;
  capTl += `tl.fromTo('#${id} .cap-in', { opacity: 0 }, { opacity: 1, duration: 0.2 }, ${c.start});\n`;
});
const capComp = `<template>
<style>
${fonts}
#root { position: absolute; inset: 0; font-family: ${face}; color: var(--ink); ${palette} }
.cap { position: absolute; }
.cap.vo { left: 200px; right: 200px; bottom: 40px; text-align: center; }
.vo-t { display: inline-block; font-size: 34px; line-height: 1.35; font-weight: 500; background: rgba(42,40,64,.86); color: #fff; padding: 10px 22px; border-radius: 10px; margin: 0; max-width: 1480px; }
.cap.side { left: 860px; top: 560px; width: 900px; }
.cap.vo.beside { left: 860px; right: 160px; bottom: 90px; text-align: left; }
.cap.under { left: 240px; right: 240px; top: 905px; }
.cap.under .cap-in { background: rgba(255,255,255,.95); border-radius: 12px; padding: 12px 22px; box-shadow: 0 8px 24px rgba(42,40,64,.12); }
.who { font-size: 28px; font-weight: 600; margin: 0 0 6px; color: var(--accent); }
.who.app { color: #3456b8; }
.said { font-size: 42px; line-height: 1.32; font-weight: 500; margin: 0; }
.cap.under .said { font-size: 34px; }
.gloss { font-size: 30px; line-height: 1.3; color: var(--muted); margin: 8px 0 0; }
</style>
<div id="root" data-composition-id="captions" data-width="1920" data-height="1080">
${capHtml}</div>
<script>
const tl = gsap.timeline({ paused: true });
${capTl}
window.__timelines["captions"] = tl;
</script>
</template>`;

// ---- Root.
const host = (id, start, len, lane, kind = 'graphics') =>
  `<div id="${id}" data-composition-id="${id}" data-composition-src="compositions/${id}.html" data-start="${start}" data-duration="${len}" data-track-index="${lane}" data-track-kind="${kind}" data-width="1920" data-height="1080"></div>`;
const audioTags = audio
  .map(
    (a) =>
      `<audio id="au-${a.id}" class="clip" data-start="${a.start}" data-duration="${a.len}"${a.media ? ` data-media-start="${a.media}"` : ''} data-track-index="${a.lane + 3}" data-volume="${a.vol}"${a.fadeOut ? ` data-fade-out="${a.fadeOut}"` : ''} src="${a.src}"></audio>`,
  )
  .join('\n    ');
const index = `<!doctype html>
<html lang="${lang === 'en' ? 'en' : 'hi'}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1920, height=1080" />
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { margin: 0; width: 1920px; height: 1080px; overflow: hidden; background: #f8f8fc; }
      #bg { position: absolute; inset: 0; background: #f8f8fc; }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="${total}" data-width="1920" data-height="1080">
    <div id="bg"></div>
    ${host('hook', edit[0].start, edit[0].len, 1)}
    ${host('title', edit[1].start, edit[1].len, 1)}
    ${host('footage', footStart, footLen, 1)}
    ${host('impact', edit.at(-2).start, edit.at(-2).len, 1)}
    ${host('end', edit.at(-1).start, edit.at(-1).len, 1)}
    ${host('captions', 0, total, 2, 'captions')}
    <audio id="au-music" class="clip" data-start="0" data-duration="${r2(Math.min(total, dur('assets/audio/music.mp3') - 0.05))}" data-track-index="9" data-volume="0.13" data-fade-in="1.5" data-fade-out="2.5" src="assets/audio/music.mp3"></audio>
    ${audioTags}
    </div>
    <script>
      window.__timelines = window.__timelines || {};
      window.__timelines["main"] = gsap.timeline({ paused: true });
    </script>
  </body>
</html>
`;

mkdirSync(A('compositions'), { recursive: true });
writeFileSync(A('compositions/hook.html'), hook);
writeFileSync(A('compositions/title.html'), title);
writeFileSync(A('compositions/footage.html'), footage);
writeFileSync(A('compositions/impact.html'), impact);
writeFileSync(A('compositions/end.html'), end);
writeFileSync(A('compositions/captions.html'), capComp);
writeFileSync(A('index.html'), index);
console.log(JSON.stringify({ lang, total, scenes: edit.map((e) => [e.scene || e.dev, e.start, e.len]) }));
