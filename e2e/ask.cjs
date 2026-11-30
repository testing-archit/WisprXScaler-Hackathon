// Ask Saathi: guideline questions answered only from the checked set, by tap,
// by voice and by typing; anything else goes to the ANM.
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
    await page.locator('.welcome-menu input').fill('हिन्दी');
    await page.locator('[data-language=hi]').click();
    await page.locator('.status').first().waitFor();
    await click('ask');
    await page.locator('[data-act="askExample"]').first().click();
    const answer = page.locator('.ask-answer p');
    await answer.waitFor();
    assert.match(await answer.innerText(), /^बीपी 140\/90 या उससे ज़्यादा/);
    assert.match(await page.locator('.ask-answer .source').innerText(), /MoHFW ANC guidelines/);
    // By voice, addressed to Saathi.
    await page.evaluate(async () => (await import('/voice/flow.mjs')).processWords('साथी आयरन की गोली कब से देनी है'));
    await answer.filter({ hasText: 'चौथे महीने से' }).waitFor();
    // Typed, and off-topic: no guess, the ANM.
    await page.fill('#askForm input', 'cricket match kab hai');
    await page.locator('#askForm button[type=submit]').click();
    await page.locator('.ask-answer.unknown p', { hasText: 'एएनएम' }).waitFor();
    assert.deepEqual(errors, []);
    console.log('PASS: Ask Saathi answers from checked guidelines by tap, voice and typing, and refers unknowns to the ANM');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
