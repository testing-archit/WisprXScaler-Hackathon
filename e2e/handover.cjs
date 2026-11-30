const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const click = (a) =>
      page
        .locator('[data-act="' + a + '"]:visible')
        .first()
        .click();
    await page.goto('http://localhost:3000');
    await page.locator('.welcome-choices summary').click();
    await page.locator('.welcome-menu input').fill('English');
    await page.locator('[data-language=en]').click();
    await page.locator('.status', { hasText: 'Synced' }).waitFor();
    assert.match(await page.locator('main h1').innerText(), /Sunita/);
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload();
    await ctx.setOffline(true);
    await click('example');
    await click('fixture');
    // BP 140/90 with swelling opens the urgent 108 screen first.
    await click('resumeUrgent');
    assert.equal(await page.locator('#v-systolic').inputValue(), '140');
    assert.equal(await page.locator('#v-person').inputValue(), '');
    await page.selectOption('#v-person', 'home-16');
    await page.fill('#v-systolic', '160');
    await click('save');
    await page.locator('#toast', { hasText: /device/i }).waitFor();
    await page.reload();
    await page
      .locator('main .visitrow', { hasText: 'Sunita Devi' })
      .first()
      .waitFor();
    await ctx.setOffline(false);
    await page.locator('.status', { hasText: 'Synced' }).waitFor();
    await click('supervisor');
    await page.locator('.welcome-choices summary').click();
    await page.locator('.welcome-menu input').fill('English');
    await page.locator('[data-language=en]').click();
    await page
      .locator('main .visitrow', { hasText: 'Sunita Devi' })
      .first()
      .click();
    assert.match(
      await page.locator('#sheetBody').innerText(),
      /Urgent handover/,
    );
    await click('markReviewed');
    await page.fill('[name=action]', 'Check in after the facility visit');
    const due = await page.evaluate(async () =>
      (await import('/screening.mjs')).planDate(),
    );
    await page.fill('[name=due]', due);
    await page.locator('#assignTask button[type=submit]').click();
    await page
      .locator('#sheetBody .task-form', {
        hasText: 'Check in after the facility visit',
      })
      .waitFor();
    await click('close');
    await click('follow');
    await page
      .locator('.visitrow', { hasText: 'Check in after the facility visit' })
      .click();
    await click('completeTask');
    await page
      .locator('#sheetBody .task-form', { hasText: 'Task completed' })
      .waitFor();
    assert.deepEqual(errors, []);
    console.log(
      'PASS: main screen, offline fixture, identity selection, urgent correction, restart, sync, acknowledgement, task assignment and completion',
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
