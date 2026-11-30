// The guided voice interview, answered by scripted speech, ending in the usual
// read-back and spoken confirmation. Run while the app is on port 3000.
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
    await page.evaluate(() =>
      window.__heard.push(
        'Rekha Devi',
        '140 by 90',
        'banana', // unclear: asked again
        '9.5',
        'ruko', // pause on the weight question
        'aage chalo', // and carry on
        '55 kilo',
        'no', // bleeding
        'no', // headache
        'no', // vision
        'yes', // swelling
        'no', // movement
        'no', // breathless
      ),
    );
    await click('interview');
    const question = page.locator('#ivQuestion');
    await question.filter({ hasText: 'Any fever?' }).waitFor({ timeout: 90000 });
    // A tap answers just as well as speech.
    await click('ivNo');
    await question.filter({ hasText: 'iron tablets' }).waitFor();
    await page.evaluate(() => window.__heard.push('no'));
    // The finished draft goes to the normal check and read-back.
    await page.locator('#sheetTitle', { hasText: 'Check the visit' }).waitFor({ timeout: 30000 });
    assert.equal(await page.locator('#v-person').inputValue(), 'home-1');
    assert.equal(await page.locator('#v-systolic').inputValue(), '140');
    assert.equal(await page.locator('#v-diastolic').inputValue(), '90');
    assert.equal(await page.locator('#v-hb').inputValue(), '9.5');
    assert.equal(await page.locator('#v-weight').inputValue(), '55');
    await page.evaluate(() => window.__heard.push('yes'));
    await page.locator('#toast', { hasText: /synced|device/i }).waitFor({ timeout: 90000 });
    const saved = await page.evaluate(async () =>
      (await (await fetch('/api/visits', {
        headers: { 'X-Register': localStorage.getItem('saathi-space') },
      })).json())
        .filter((v) => v.person === 'home-1')
        .sort((a, b) => b.at.localeCompare(a.at))[0],
    );
    assert.equal(saved.systolic, 140);
    assert.equal(saved.hb, 9.5);
    assert.equal(saved.weight, 55);
    assert.equal(saved.iron, false);
    assert.deepEqual(saved.symptoms, ['swelling']);
    assert.deepEqual(errors, []);
    console.log('PASS: guided interview by voice and tap, unclear answer re-asked, pause and resume by voice, read-back and spoken confirmation');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
