// The ASHA prepares a WhatsApp or SMS alert for the ANM from a flagged visit,
// by tapping or by saying "ANM ko bhejo". Run while the app is on port 3000.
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

    // Tap: open the flagged visit and its alert.
    await click('visits');
    // The register opens on the Women list; visits are the second tab.
    await page.locator('[data-act="registerView"][data-view="visits"]').click();
    await page.locator('main .visitrow[data-id="seed-home-2"]').click();
    await click('alertAnm');
    const message = page.locator('#alertMessage');
    await message.waitFor();
    const text = await message.innerText();
    assert.match(text, /^ASHA Saathi alert\nAnita Kumari, Belwa\.\nBP 148\/94/);
    assert.match(text, /Please review\.\nASHA Sunita Kumari, /);
    const wa = page.locator('#alertWhatsapp');
    assert.equal(await wa.getAttribute('href'), 'https://wa.me/?text=' + encodeURIComponent(text));
    await page.fill('#alertNumber', '98765 43210');
    assert.match(await wa.getAttribute('href'), /^https:\/\/wa\.me\/919876543210\?text=ASHA%20Saathi/);
    assert.match(await page.locator('#alertSms').getAttribute('href'), /^sms:\+919876543210\?body=/);
    await click('close');

    // Voice: the same message is opened and read aloud; the number is remembered.
    await page.evaluate(async () => (await import('/voice/flow.mjs')).processWords('Anita ka ANM ko bhejo'));
    await message.waitFor();
    assert.equal(await page.locator('#alertNumber').inputValue(), '9876543210');
    await page.locator('#readbackText', { hasText: 'ASHA Saathi alert' }).waitFor();
    assert.deepEqual(errors, []);
    console.log('PASS: ANM alert by tap and by voice, WhatsApp and SMS links, remembered number');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
