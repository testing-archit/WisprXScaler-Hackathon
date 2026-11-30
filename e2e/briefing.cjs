// The ASHA's morning briefing: shown on the home screen, read on the day's
// first tap, and on request by voice. Run while the app is on port 3000.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const ctx = await browser.newContext();
    // No device voice, so readback appears as large text that the test can read.
    await ctx.addInitScript(() => Object.defineProperty(window, 'speechSynthesis', { value: undefined }));
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(process.env.BASE || 'http://localhost:3000');
    await page.locator('.welcome-choices summary').click();
    await page.locator('.welcome-menu input').fill('English');
    await page.locator('[data-language=en]').click();
    await page.locator('.status', { hasText: 'Synced' }).waitFor();
    await page.locator('.panel h2', { hasText: 'Today’s briefing' }).waitFor();
    assert.equal(await page.locator('#readbackText').count(), 0);
    // First tap of the day on the page itself reads the briefing.
    await page.locator('main h1').click();
    const text = page.locator('#readbackText');
    await text.waitFor();
    assert.match(await text.innerText(), /^Namaste Sunita\. Here is today\. .*home visits due: /);
    // Only once a day.
    await page.evaluate(() => document.getElementById('readbackText').remove());
    await page.locator('main h1').click();
    await page.waitForTimeout(500);
    assert.equal(await text.count(), 0);
    // On request by voice.
    // As from the microphone: the listening sheet is open when the words arrive,
    // and it must close so the home screen is usable while the plan is read.
    await page.evaluate(() => document.getElementById('sheet').showModal());
    await page.evaluate(async () => (await import('/voice/flow.mjs')).processWords('Aaj ka plan batao'));
    await text.waitFor();
    assert.match(await text.innerText(), /^Namaste Sunita/);
    assert.equal(await page.evaluate(() => document.getElementById('sheet').open), false);
    assert.deepEqual(errors, []);
    console.log('PASS: briefing card, first-tap readback once a day, spoken request');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
