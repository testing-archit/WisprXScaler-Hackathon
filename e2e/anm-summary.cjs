// The ANM's daily spoken summary, from the button and by voice.
// Run while the app is on port 3000, or set BASE.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const ctx = await browser.newContext();
    await ctx.addInitScript(() => {
      // Each recognition session returns the next scripted phrase.
      window.__heard = [];
      class ScriptedRecognition {
        start() {
          const text = window.__heard.shift();
          setTimeout(() => {
            if (text == null) return this.onerror?.({ error: 'no-speech' });
            const result = [{ transcript: text, confidence: 0.95 }];
            result.isFinal = true;
            this.onresult?.({ results: [result] });
            this.onend?.();
          }, 50);
        }
        stop() {}
        abort() {}
      }
      window.SpeechRecognition = window.webkitSpeechRecognition = ScriptedRecognition;
      // No device voice, so readback ends immediately instead of waiting on audio.
      Object.defineProperty(window, 'speechSynthesis', { value: undefined });
    });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const click = (a) => page.locator('[data-act="' + a + '"]:visible').first().click();
    const ask = async (...phrases) => {
      await page.evaluate((p) => window.__heard.push(...p), phrases);
      await click('anmVoice');
    };
    const status = page.locator('#anmVoiceStatus');
    await page.goto(process.env.BASE || 'http://localhost:3000');
    await page.locator('.welcome-choices summary').click();
    await page.locator('.welcome-menu input').fill('English');
    await page.locator('[data-language=en]').click();
    await page.locator('.status', { hasText: 'Synced' }).waitFor();
    await click('supervisor');

    await click('anmSummary');
    await status.filter({ hasText: /^Today’s summary for your ASHAs\./ }).waitFor();
    const text = await status.innerText();
    assert.match(text, /urgent, awaiting your review: /);
    assert.match(text, /Low stock: /);
    await ask('Aaj ki report sunao');
    await status.filter({ hasText: /^Today’s summary for your ASHAs\./ }).waitFor();
    assert.deepEqual(errors, []);
    console.log('PASS: ANM daily summary from the button and by voice');
    console.log(text);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
