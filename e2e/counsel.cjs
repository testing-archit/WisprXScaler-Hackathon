// Advice for the mother: chosen from her findings, played in full, remembered,
// and asked for by voice. Run while the app is on port 3000.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const ctx = await browser.newContext();
    await ctx.addInitScript(() => Object.defineProperty(window, 'speechSynthesis', { value: undefined }));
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
    await page.locator('[data-act="mother"][data-id="home-2"]').click();
    await page.locator('main h1', { hasText: 'Anita Kumari' }).waitFor();
    await click('counsel');
    const items = page.locator('.counsel-item');
    await items.first().waitFor();
    // Anita's BP has been raised at two visits: the BP advice comes first.
    assert.match(await items.first().innerText(), /^Anita, your blood pressure is high\./);
    assert.match(await items.last().innerText(), /go to the hospital at once/);
    await click('counselAll');
    await page.locator('.counsel-item small', { hasText: 'Played' }).nth((await items.count()) - 1).waitFor({ timeout: 30000 });
    await click('close');
    // The profile timeline records that advice was given.
    await page.locator('.timeline', { hasText: 'Advice given' }).waitFor();
    // By voice, for the woman whose profile is open.
    await page.evaluate(async () => (await import('/voice/flow.mjs')).processWords('salaah sunao'));
    await page.locator('#sheetTitle', { hasText: 'Advice for Anita Kumari' }).waitFor();
    await page.locator('#readbackText', { hasText: 'blood pressure is high' }).waitFor();
    assert.deepEqual(errors, []);
    console.log('PASS: advice chosen from findings, played in full, recorded on the timeline, asked for by voice');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
