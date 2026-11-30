// A WhatsApp-style Opus voice note of the Hindi sample visit, uploaded from the
// home screen. With server speech it becomes a filled visit to check; without
// it, the converted note waits on the device for transcription.
// Run while the app is on port 3000.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const ctx = await browser.newContext();
    await ctx.addInitScript(() => Object.defineProperty(window, 'speechSynthesis', { value: undefined }));
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('http://localhost:3000');
    await page.locator('.welcome-choices summary').click();
    await page.locator('.welcome-menu input').fill('हिन्दी');
    await page.locator('[data-language=hi]').click();
    await page.locator('.status').first().waitFor();
    const providers = await page.evaluate(async () => (await fetch('/api/providers', { headers: { 'X-Register': localStorage.getItem('saathi-space') } })).json());
    await page.locator('#voiceNoteFile').setInputFiles(path.join(__dirname, 'fixtures', 'note-hi.opus'));
    if (providers.sarvam || providers.offline) {
      await page.locator('#v-systolic').waitFor({ timeout: 120000 });
      assert.equal(await page.locator('#v-systolic').inputValue(), '128');
      assert.equal(await page.locator('#v-diastolic').inputValue(), '84');
      assert.equal(await page.locator('#v-person').inputValue(), 'home-1');
      console.log('PASS: Opus voice note decoded, transcribed by the server and turned into a visit to check');
    } else {
      // No speech engine: the converted note is kept for later transcription.
      await page.locator('.panel', { has: page.locator('[data-act="resume"]') }).waitFor({ timeout: 30000 });
      const clip = await page.evaluate(async () => {
        const { items } = await import('/storage.mjs');
        const { idkey } = await import('/state.mjs');
        const [c] = await items(idkey('audio'));
        const head = new DataView(await c.blob.slice(0, 44).arrayBuffer());
        return { rate: head.getUint32(24, true), channels: head.getUint16(22, true), bytes: c.blob.size };
      });
      assert.deepEqual([clip.rate, clip.channels], [16000, 1]);
      assert.ok(clip.bytes > 16000 * 2 * 3, 'several seconds of audio');
      console.log('PASS: Opus voice note decoded to 16 kHz mono and kept on the device for transcription');
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
