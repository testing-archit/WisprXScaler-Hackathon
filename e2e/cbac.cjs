// The NCD checklist (CBAC) by voice, with scripted speech in place of a
// microphone. Run while the app is on port 3000, or set BASE.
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
    await page.goto(process.env.BASE || 'http://localhost:3000');
    await page.locator('.welcome-choices summary').click();
    await page.locator('.welcome-menu input').fill('English');
    await page.locator('[data-language=en]').click();
    await page.locator('.status', { hasText: 'Synced' }).waitFor();
    await click('visits');
    await page.locator('[data-act="registerView"][data-view="cbac"]').click();
    await page.locator('#rowlist').waitFor();
    // On Rekha's profile, the whole checklist in one Hinglish sentence.
    await click('visits');
    await page.locator('[data-act="registerView"][data-view="women"]').click();
    await page.locator('#rowlist [data-act="mother"][data-id="home-1"]').click();
    await page.locator('#cbacSection', { hasText: 'No checklist yet' }).waitFor();
    await page.evaluate(() =>
      window.__heard.push('Rekha CBAC, umar paintalis, kamar baanve, roz tambaku, sharab nahi, kasrat nahi, parivar mein sugar, do hafte se khansi', 'haan'),
    );
    await page.locator('#cbacSection [data-act="cbacListen"]').click();
    await page.locator('#toast', { hasText: 'CBAC checklist recorded' }).waitFor({ timeout: 30000 });
    await page.locator('#cbacSection', { hasText: 'Score 8, above 4' }).waitFor();
    await page.locator('#cbacSection', { hasText: 'Refer for a TB test: cough' }).waitFor();
    const saved = await page.evaluate(async () =>
      (await (await fetch('/api/cbac', { headers: { 'X-Register': localStorage.getItem('saathi-space') } })).json()).filter((e) => e.person === 'home-1'),
    );
    assert.deepEqual(saved.map((e) => [e.age, e.waist, e.tobacco, e.inactive, e.familyHistory, e.signs.join()]), [[45, 92, 'daily', true, true, 'cough']]);
    await page.locator('#cbacSection', { hasText: 'TB test' }).waitFor();
    // The sputum sample, then a screening result, each read back and confirmed.
    await page.evaluate(() => window.__heard.push('Rekha ka balgam bhej diya', 'haan'));
    await page.locator('#cbacSection [data-act="cbacListen"]').click();
    await page.locator('#toast', { hasText: 'Sputum sample recorded' }).waitFor({ timeout: 30000 });
    await page.locator('#cbacSection', { hasText: 'Screen at NCD day' }).waitFor();
    await page.evaluate(() => window.__heard.push('Rekha NCD jaanch, BP ek sau pachaas by chhiyanve, sugar do sau das', 'haan'));
    await page.locator('#cbacSection [data-act="cbacListen"]').click();
    await page.locator('#toast', { hasText: 'Screening result recorded' }).waitFor({ timeout: 30000 });
    await page.locator('#cbacSection', { hasText: 'BP 150/96, high. Sugar 210, high.' }).waitFor();
    await page.locator('#cbacSection', { hasText: 'Confirm at PHC' }).waitFor();
    // A "no" saves nothing.
    await page.evaluate(() => window.__heard.push('Rekha ne BP ki dawa li', 'nahi'));
    await page.locator('#cbacSection [data-act="cbacListen"]').click();
    await page.locator('#toast', { hasText: 'Not saved' }).waitFor({ timeout: 30000 });
    await page.evaluate(() => window.__heard.push('Rekha ne BP ki dawa li', 'haan'));
    await page.locator('#cbacSection [data-act="cbacListen"]').click();
    await page.locator('#toast', { hasText: 'Medicine recorded' }).waitFor({ timeout: 30000 });
    await page.locator('#cbacSection', { hasText: 'BP medicine, last' }).waitFor();
    const kinds = await page.evaluate(async () =>
      (await (await fetch('/api/cbac', { headers: { 'X-Register': localStorage.getItem('saathi-space') } })).json())
        .filter((e) => e.person === 'home-1')
        .map((e) => e.kind || 'checklist')
        .sort(),
    );
    assert.deepEqual(kinds, ['checklist', 'medicine', 'screening', 'sputum']);
    // Her husband, added by voice, then his own checklist with the male waist bands.
    await page.evaluate(() => window.__heard.push('Rekha ke pati Ramesh, umar adtalis, jodo', 'haan'));
    await page.locator('#cbacSection [data-act="cbacListen"]').click();
    await page.locator('#toast', { hasText: 'Family member added' }).waitFor({ timeout: 30000 });
    await page.locator('#cbacSection .member-row', { hasText: 'Ramesh · husband, 48' }).waitFor();
    await page.locator('#cbacSection .member-row', { hasText: 'CBAC due' }).waitFor();
    await page.evaluate(() =>
      window.__heard.push('Ramesh CBAC, kamar 98, roz bidi, roz sharab, kasrat nahi, parivar mein BP nahi', 'haan'),
    );
    await page.locator('#cbacSection [data-act="cbacListen"]').click();
    await page.locator('#toast', { hasText: 'CBAC checklist recorded' }).waitFor({ timeout: 30000 });
    // 48 years 1, waist 98 cm for a man 1, daily tobacco 2, alcohol 1, inactive 1: 6.
    await page.locator('#cbacSection .member-row', { hasText: 'Score 6, above 4' }).waitFor();
    // It heads the CBAC register, and the ANM hears it in her summary.
    await click('visits');
    await page.locator('[data-act="registerView"][data-view="cbac"]').click();
    const download = page.waitForEvent('download');
    await click('ncdCsv');
    const csv = require('node:fs').readFileSync(await (await download).path(), 'utf8');
    assert.match(csv, /"Rekha Devi".*"150\/96","210"/);
    await click('supervisor');
    await click('anmSummary');
    await page.locator('#anmVoiceStatus', { hasText: /NCD or TB follow-up: .*Pooja/ }).waitFor();
    assert.deepEqual(errors, []);
    console.log('PASS: CBAC, sputum, screening, medicine and a family member by voice; a no saves nothing; NCD export; ANM summary');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
