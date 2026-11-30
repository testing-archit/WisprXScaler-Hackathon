// The ANM's review queue by voice, with scripted speech in place of a
// microphone. Run while the app is on port 3000.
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
    await page.goto('http://localhost:3000');
    await page.locator('.welcome-choices summary').click();
    await page.locator('.welcome-menu input').fill('English');
    await page.locator('[data-language=en]').click();
    await page.locator('.status', { hasText: 'Synced' }).waitFor();
    await click('supervisor');
    await page.locator('.welcome-choices summary').click();
    await page.locator('.welcome-menu input').fill('English');
    await page.locator('[data-language=en]').click();

    await ask('Kitne high risk hain');
    await status.filter({ hasText: /^\d+ urgent and \d+ awaiting review in all\./ }).waitFor();
    const before = Number((await status.innerText()).match(/and (\d+) awaiting/)[1]);
    await ask('Kaun urgent hai');
    await status.filter({ hasText: /urgent, awaiting review: .*ASHA/ }).waitFor();

    // Acknowledge by name, confirmed with "haan".
    await ask('Anita dekh liya', 'haan');
    await page.locator('#toast', { hasText: 'Review recorded' }).waitFor();
    const reviewed = await page.evaluate(
      async () => (await (await fetch('/api/visits', {
        headers: { 'X-Register': localStorage.getItem('saathi-space') },
      })).json()).find((v) => v.id === 'seed-home-2').reviewed,
    );
    assert.equal(reviewed, true);
    await click('close');
    await ask('Kitne high risk hain');
    await status.filter({ hasText: 'awaiting review in all' }).waitFor();
    assert.equal(Number((await status.innerText()).match(/and (\d+) awaiting/)[1]), before - 1);

    // Once acknowledged, the name has nothing left to review.
    await ask('Anita dekh liya');
    await status.filter({ hasText: 'Nothing is awaiting review for that name.' }).waitFor();
    assert.deepEqual(errors, []);
    console.log('PASS: spoken queue count, urgent list, acknowledgement by name and repeat');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
