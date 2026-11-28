const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({
    channel: 'chrome',
    args: [
      '--use-fake-device-for-media-stream',
      '--use-file-for-fake-audio-capture=' + path.resolve(__dirname, '../app/public/example-hi.wav'),
    ],
  });
  try {
    const context = await browser.newContext({ viewport: { width: 375, height: 720 }, permissions: ['microphone'] });
    await context.addInitScript(() => localStorage.setItem('saathi-local', '1'));
    const page = await context.newPage();
    await page.goto('http://localhost:3000');
    const picker = page.locator('.language-picker');
    assert.equal(await picker.locator('[data-language]:visible').count(), 0);
    await page.locator('.welcome-speak').click();
    await page.waitForFunction(() => localStorage.getItem('saathi-language') === 'hi', null, {timeout: 350000});
    await page.locator('main [data-act=record]').waitFor();
    console.log('PASS: Hindi audio selected Hindi and opened the register.');
    await page.locator('[data-act=language]').click();
    await page.evaluate(() => {
      navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('Denied', 'NotAllowedError'); };
    });
    await page.locator('.welcome-speak').click();
    await page.locator('.welcome-status', { hasText: 'माइक्रोफ़ोन' }).waitFor();
    await picker.locator('summary').click();
    assert.equal(await picker.locator('[data-language]').count(), 30);
    await picker.locator('input').fill('Konkani');
    const choice = picker.locator('[data-language=kok]');
    await choice.waitFor();
    assert.equal(await picker.evaluate((el) => el.scrollWidth <= window.innerWidth), true);
    await choice.click();
    assert.equal(await page.evaluate(() => localStorage.getItem('saathi-language')), 'kok');
    console.log('PASS: permission-denied fallback, mobile layout and manual Konkani selection.');
  } finally {
    await browser.close();
  }
})().catch((err) => { console.error(err); process.exitCode = 1; });
