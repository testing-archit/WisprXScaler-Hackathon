// Medicine stock by voice: a spoken handout is read back, confirmed and saved,
// the balance drops, and the ANM sees low stock across ASHAs.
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
    await page.goto('http://localhost:3000');
    await page.locator('.welcome-choices summary').click();
    await page.locator('.welcome-menu input').fill('English');
    await page.locator('[data-language=en]').click();
    await page.locator('.status', { hasText: 'Synced' }).waitFor();
    await click('stock');
    const iron = page.locator('.stock-row', { hasText: 'Iron-folic acid' });
    await iron.waitFor();
    assert.match(await iron.innerText(), /200/);
    await page.evaluate(() => window.__heard.push('Rekha ko 30 iron ki goli di', 'haan'));
    await click('stockListen');
    await page.locator('#toast', { hasText: 'Stock updated' }).waitFor({ timeout: 30000 });
    await page.locator('.stock-row', { hasText: 'Iron-folic acid' }).filter({ hasText: '170' }).waitFor();
    const saved = await page.evaluate(async () =>
      (await (await fetch('/api/stock', { headers: { 'X-Register': localStorage.getItem('saathi-space') } })).json()).filter((e) => !e.id.startsWith('seed-')),
    );
    assert.equal(saved.length, 1);
    assert.deepEqual([saved[0].item, saved[0].qty, saved[0].person, saved[0].kind], ['ifa', 30, 'home-1', 'given']);
    await click('close');
    await click('supervisor');
    await page.locator('[data-act="supView"][data-view="analytics"]').click();
    const meena = page.locator('.perf tr', { hasText: 'Meena Devi' }).last();
    assert.match(await meena.innerText(), /40 · Low/);
    assert.deepEqual(errors, []);
    console.log('PASS: stock handout by voice, read back and confirmed, balance updated, low stock shown to the ANM');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
