// Child growth: the under-five list puts the underweight child first, her chart
// is drawn against the WHO lines, and a spoken weighing is confirmed and saved.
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
    await page.locator('[data-act="registerView"][data-view="children"]').click();
    const first = page.locator('#rowlist .visitrow').first();
    await first.waitFor();
    assert.match(await first.innerText(), /Pinki[\s\S]*Severely underweight/);
    await first.click();
    const card = page.locator('#child-child-home-2');
    await card.waitFor();
    assert.match(await card.innerText(), /z -3\.\d+ · Severely underweight/);
    assert.equal(await card.locator('.series.reference').count(), 2);
    // A spoken weighing for Golu, from anywhere.
    await page.evaluate(() => window.__heard.push('haan'));
    await page.evaluate(async () => (await import('/voice/flow.mjs')).processWords('Golu ka wazan saade aath kilo'));
    await page.locator('#toast', { hasText: 'Weight recorded' }).waitFor({ timeout: 30000 });
    const saved = await page.evaluate(async () =>
      (await (await fetch('/api/growth', { headers: { 'X-Register': localStorage.getItem('saathi-space') } })).json()).filter((e) => e.kind === 'weight' && !e.id.startsWith('seed-')),
    );
    assert.deepEqual(saved.map((e) => [e.childId, e.weight]), [['child-home-1', 8.5]]);
    // Her own weight is not taken as a child's.
    await page.evaluate(async () => (await import('/voice/flow.mjs')).processWords('Rekha ka wazan 55 kilo'));
    await page.locator('#sheetTitle', { hasText: 'Check the visit' }).waitFor();
    assert.deepEqual(errors, []);
    console.log("PASS: under-five list by risk, WHO growth chart, spoken weighing confirmed and saved, mother's weight kept as a visit");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
