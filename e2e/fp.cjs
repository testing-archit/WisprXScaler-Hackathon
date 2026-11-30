// Family planning: the register lists who needs what, and a spoken entry on a
// profile is read back, confirmed and saved.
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
    await click('visits');
    await page.locator('[data-act="registerView"][data-view="fp"]').click();
    const rows = page.locator('#rowlist .visitrow');
    await rows.first().waitFor();
    // Sunita's women: the new mother with no method comes first.
    assert.match(await rows.first().innerText(), /Counsel on spacing now/);
    assert.match(await page.locator('#rowlist').innerText(), /Plans Copper-T \(IUCD\) after delivery/);
    // On a profile, by voice: a plan for after delivery.
    await page.locator('#rowlist [data-act="mother"][data-id="home-1"]').click();
    await page.locator('#fpSection').waitFor();
    await page.evaluate(() => window.__heard.push('Rekha copper-T lagwayegi', 'haan'));
    await page.locator('#fpSection [data-act="fpListen"]').click();
    await page.locator('#toast', { hasText: 'Family planning recorded' }).waitFor({ timeout: 30000 });
    await page.locator('#fpSection', { hasText: 'Plans Copper-T (IUCD) after delivery' }).waitFor();
    const saved = await page.evaluate(async () =>
      (await (await fetch('/api/fp', { headers: { 'X-Register': localStorage.getItem('saathi-space') } })).json()).filter((e) => e.person === 'home-1'),
    );
    assert.deepEqual(saved.map((e) => [e.method, e.kind]), [['ppiucd', 'planned']]);
    assert.deepEqual(errors, []);
    console.log('PASS: family planning register sorted by need, spoken plan read back, confirmed and saved');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
