// Records the real app for the film. Each recorded voice line is handed to
// the app as its microphone (getUserMedia), so the app really hears and
// recognises it. Logs when each clip and readback starts, for the edit.
// Usage: node record.cjs <e2e dir with playwright> <app url> <voice dir> <out dir> <phase>
const path = require('node:path');
const fs = require('node:fs');
const [e2e, base, voiceDir, outDir, phase = 'asha'] = process.argv.slice(2);
const { chromium } = require(path.join(e2e, 'node_modules/playwright'));
const log = [];
let saved = 0;
let t0 = 0;
const mark = (what, extra = {}) => log.push({ t: +((Date.now() - t0) / 1000).toFixed(2), what, ...extra });

async function setup(browser, { phone, lang, space }) {
  const size = phone ? { width: 412, height: 915 } : { width: 1440, height: 900 };
  const ctx = await browser.newContext({
    viewport: size,
    deviceScaleFactor: 1,
    recordVideo: { dir: outDir, size },
    acceptDownloads: true,
    permissions: ['microphone'],
  });
  await ctx.addInitScript(({ space }) => {
    if (space) localStorage.setItem('saathi-space', space);
    const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
    localStorage.setItem('saathi-briefed/Sunita Kumari/' + day, '1');
    window.__clipQueue = [];
    window.__speaking = 0;
    // One audio graph: every sound the app plays and every clip it hears is
    // mixed into a recorder, so the film gets the app's own audio in sync.
    let mix = null;
    const graph = () => {
      if (mix) return mix;
      const ctx = new AudioContext();
      const dest = ctx.createMediaStreamDestination();
      const rec = new MediaRecorder(dest.stream, { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 192000 });
      const chunks = [];
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      rec.start(1000);
      mix = { ctx, dest, rec, chunks, startedAt: Date.now() };
      window.__mix = mix;
      return mix;
    };
    const wired = new WeakSet();
    const origPlay = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      const m = graph();
      if (!wired.has(this) && !this.__clip) {
        wired.add(this);
        const src = m.ctx.createMediaElementSource(this);
        src.connect(m.ctx.destination);
        src.connect(m.dest);
        this.addEventListener('playing', () => {
          window.__speaking++;
          // Keep the exact sound as it starts, so the film can lay it in at
          // this moment without relying on a recorder's clock.
          const at = Date.now();
          const src = this.currentSrc;
          fetch(src)
            .then((r) => r.arrayBuffer())
            .then((b) => {
              const u = new Uint8Array(b);
              let s = '';
              for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
              window.__saveAudio?.(at, btoa(s), this.currentTime);
            })
            .catch(() => window.__clipLog?.('(app audio, not saved)'));
        });
        const off = () => { window.__speaking = Math.max(0, window.__speaking - 1); };
        this.addEventListener('ended', off);
        this.addEventListener('pause', off);
      }
      return origPlay.call(this);
    };
    window.__dumpMix = async () => {
      if (!mix) return null;
      await new Promise((r) => { mix.rec.onstop = r; mix.rec.stop(); });
      const buf = new Uint8Array(await new Blob(mix.chunks).arrayBuffer());
      let s = '';
      for (let i = 0; i < buf.length; i += 32768) s += String.fromCharCode(...buf.subarray(i, i + 32768));
      return { b64: btoa(s), startedAt: mix.startedAt };
    };
    const md = navigator.mediaDevices;
    const real = md.getUserMedia.bind(md);
    md.getUserMedia = async (c) => {
      const name = window.__clipQueue.shift();
      const m = graph();
      const dest = m.ctx.createMediaStreamDestination();
      if (!name) {
        // Nothing queued: a silent microphone, never Chrome's fake beeps.
        const gain = m.ctx.createGain();
        gain.gain.value = 0;
        const osc = m.ctx.createOscillator();
        osc.connect(gain).connect(dest);
        osc.start();
        window.__clipLog?.('(silence)');
        return dest.stream;
      }
      const el = new Audio('/__clip/' + name);
      el.__clip = true;
      const src = m.ctx.createMediaElementSource(el);
      src.connect(dest);
      src.connect(m.dest);
      await origPlay.call(el);
      window.__clipLog?.(name);
      return dest.stream;
    };
  }, { space });
  await ctx.route('**/__clip/*', (route) => {
    const name = decodeURIComponent(route.request().url().split('/__clip/')[1]);
    route.fulfill({ path: path.join(voiceDir, name), contentType: 'audio/wav' });
  });
  const page = await ctx.newPage();
  await page.exposeFunction('__clipLog', (name) => mark('clip', { name }));
  await page.exposeFunction('__saveAudio', (at, b64, startedAt) => {
    const file = 'app-' + String(++saved).padStart(3, '0') + '.audio';
    fs.writeFileSync(path.join(outDir, file), Buffer.from(b64, 'base64'));
    log.push({ t: +((at - t0) / 1000).toFixed(2), what: 'app', file, offset: startedAt });
  });
  page.on('pageerror', (e) => mark('pageerror', { msg: e.message }));
  t0 = Date.now();
  return { ctx, page };
}

const queue = (page, ...names) => page.evaluate((n) => window.__clipQueue.push(...n), names);
const act = async (page, a, label) => {
  mark('click', { act: a, label });
  await page.locator('[data-act="' + a + '"]:visible').first().click({ timeout: 90000 });
};
const shot = (page, name) => page.screenshot({ path: path.join(outDir, name + '.png') });
// Wait until the app has been silent for a moment (no readback playing).
async function quiet(page, label, ms = 1500, max = 60000) {
  const start = Date.now();
  let calm = 0;
  while (Date.now() - start < max) {
    await page.waitForTimeout(250);
    calm = (await page.evaluate(() => window.__speaking)) ? 0 : calm + 250;
    if (calm >= ms) break;
  }
  mark('quiet', { label });
}
async function saveMix(page) {
  const mix = await page.evaluate(() => window.__dumpMix());
  if (!mix) return;
  fs.writeFileSync(path.join(outDir, 'mix.webm'), Buffer.from(mix.b64, 'base64'));
  mark('mixStarted', { offset: +((mix.startedAt - t0) / 1000).toFixed(2) });
}

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch({
    channel: 'chrome',
    args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
  });
  const { ctx, page } = await setup(browser, { phone: true });
  const downloads = [];
  page.on('download', (d) => downloads.push(d));
  await page.goto(base);
  await page.locator('.welcome-choices summary').click();
  await page.locator('.welcome-menu input').fill('Hindi');
  await page.locator('[data-language=hi]').click();
  await page.locator('.status').first().waitFor();
  await page.waitForTimeout(2500);
  mark('home');
  // S4: morning plan by voice.
  await queue(page, '01-plan.wav');
  await act(page, 'record', 'plan');
  await page.waitForTimeout(4000);
  await quiet(page, 'plan read', 2000, 90000);
  await shot(page, 'a-plan');
  // S5: the visit, the 108 screen, the readback, a correction and a yes.
  await queue(page, '02-visit.wav');
  await act(page, 'record', 'visit');
  await page.locator('[data-act="resumeUrgent"]:visible').waitFor({ timeout: 60000 });
  mark('urgent screen');
  await page.waitForTimeout(2500);
  await quiet(page, 'urgent read');
  await shot(page, 'b-urgent');
  await act(page, 'resumeUrgent', 'back to visit');
  await page.waitForTimeout(1500);
  await shot(page, 'c-check');
  await act(page, 'read', 'read back');
  await page.waitForTimeout(1500);
  await quiet(page, 'read back done', 1500);
  await queue(page, '03-correction.wav', '04-haan.wav');
  await act(page, 'correct', 'speak correction');
  await page.waitForTimeout(8000);
  await shot(page, 'd-corrected');
  await quiet(page, 'after correction', 2500, 90000);
  await page.waitForTimeout(6000);
  await quiet(page, 'after yes', 2500, 60000);
  await shot(page, 'e-saved');
  mark('scene', { name: 'ncd' });
  // S7: evening, the same household: her husband added, then his checklist.
  await act(page, 'mother', 'open Rekha');
  await page.locator('#cbacSection').waitFor();
  await page.waitForTimeout(2500);
  await page.evaluate(() => (() => { const el = document.getElementById('cbacSection'); if (el) window.scrollBy(0, el.getBoundingClientRect().top - 76); })());
  await page.waitForTimeout(1500);
  await shot(page, 'f-ncd');
  await queue(page, '05-member.wav', '06-haan.wav');
  await act(page, 'cbacListen', 'add husband');
  await page.locator('#cbacSection .member-row').waitFor({ timeout: 90000 });
  await quiet(page, 'member added', 2000);
  await page.evaluate(() => (() => { const el = document.getElementById('cbacSection'); if (el) window.scrollBy(0, el.getBoundingClientRect().top - 76); })());
  await shot(page, 'g-member');
  await queue(page, '07-cbac.wav', '08-haan.wav');
  await act(page, 'cbacListen', 'husband CBAC');
  await page.locator('#cbacSection .member-row', { hasText: /स्कोर|Score/ }).waitFor({ timeout: 120000 });
  await quiet(page, 'cbac saved', 2000);
  await page.evaluate(() => (() => { const el = document.getElementById('cbacSection'); if (el) window.scrollBy(0, el.getBoundingClientRect().top - 76); })());
  await page.waitForTimeout(1000);
  await shot(page, 'h-cbac');
  const space = await page.evaluate(() => localStorage.getItem('saathi-space'));
  await saveMix(page);
  fs.writeFileSync(path.join(outDir, 'log.json'), JSON.stringify(log, null, 1));
  await ctx.close();
  fs.renameSync(path.join(outDir, 'mix.webm'), path.join(outDir, 'phone-mix.webm'));
  for (const f of fs.readdirSync(outDir)) if (f.endsWith('.webm') && f.startsWith('page@')) fs.renameSync(path.join(outDir, f), path.join(outDir, 'phone.webm'));
  fs.renameSync(path.join(outDir, 'log.json'), path.join(outDir, 'phone-log.json'));

  // S6 and S8: the ANM's desk, in English, on the same register.
  log.length = 0;
  const desk = await setup(browser, { phone: false, space });
  const dp = desk.page;
  await dp.goto(base);
  await dp.locator('.welcome-choices summary').click();
  await dp.locator('.welcome-menu input').fill('English');
  await dp.locator('[data-language=en]').click();
  await dp.locator('.status', { hasText: 'Synced' }).waitFor({ timeout: 30000 });
  await dp.waitForTimeout(1500);
  mark('scene', { name: 'anm' });
  await act(dp, 'supervisor', 'supervisor');
  await dp.waitForTimeout(2500);
  await shot(dp, 'i-anm');
  const rekha = dp.locator('[data-act="detail"]', { hasText: 'Rekha' }).first();
  if (await rekha.count()) {
    mark('click', { act: 'detail', label: 'Rekha' });
    await rekha.click();
    await dp.waitForTimeout(3000);
    await shot(dp, 'j-rekha');
    if (await dp.locator('[data-act="markReviewed"]:visible').count()) {
      await act(dp, 'markReviewed', 'reviewed');
      await dp.waitForTimeout(2500);
    }
    await shot(dp, 'k-reviewed');
    if (await dp.locator('[data-act="close"]:visible').count()) await act(dp, 'close', 'close');
    await dp.waitForTimeout(1500);
  }
  await queue(dp, '10-report.wav');
  await act(dp, 'anmVoice', 'aaj ki report');
  await dp.waitForFunction(() => window.__speaking > 0, null, { timeout: 30000 }).catch(() => {});
  await quiet(dp, 'report read', 2500, 90000);
  await shot(dp, 'l-report');
  await act(dp, 'visits', 'register');
  await dp.locator('[data-act="registerView"][data-view="cbac"]').click();
  mark('click', { act: 'registerView', label: 'cbac tab' });
  await dp.waitForTimeout(2500);
  await shot(dp, 'm-cbac');
  await act(dp, 'ncdCsv', 'ncd export');
  await dp.waitForTimeout(2000);
  await act(dp, 'language', 'languages');
  await dp.waitForTimeout(1500);
  await shot(dp, 'n-langs');
  for (let i = 0; i < 6; i++) {
    await dp.mouse.wheel(0, 250);
    await dp.waitForTimeout(400);
  }
  await dp.waitForTimeout(1000);
  await saveMix(dp);
  fs.writeFileSync(path.join(outDir, 'log.json'), JSON.stringify(log, null, 1));
  await desk.ctx.close();
  if (fs.existsSync(path.join(outDir, 'mix.webm'))) fs.renameSync(path.join(outDir, 'mix.webm'), path.join(outDir, 'desk-mix.webm'));
  for (const f of fs.readdirSync(outDir)) if (f.endsWith('.webm') && f.startsWith('page@')) fs.renameSync(path.join(outDir, f), path.join(outDir, 'desk.webm'));
  fs.renameSync(path.join(outDir, 'log.json'), path.join(outDir, 'desk-log.json'));
  await browser.close();
  return;
  fs.writeFileSync(path.join(outDir, 'log.json'), JSON.stringify(log, null, 1));
  await ctx.close();
  await browser.close();
})().catch((e) => {
  console.error(e);
  fs.writeFileSync(path.join(outDir, 'log.json'), JSON.stringify(log, null, 1));
  process.exit(1);
});
