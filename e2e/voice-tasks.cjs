// Spoken follow-up tasks, end to end, with scripted speech in place of a microphone.
// The ANM dictates a task and confirms it; the ASHA closes it by voice; the
// supervisor exports the RCH entry sheet. Run while the app is on port 3000.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const ctx = await browser.newContext({ acceptDownloads: true });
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
    const hear = (...phrases) => page.evaluate((p) => window.__heard.push(...p), phrases);
    await page.goto('http://localhost:3000');
    await page.locator('.welcome-choices summary').click();
    await page.locator('.welcome-menu input').fill('English');
    await page.locator('[data-language=en]').click();
    await page.locator('.status', { hasText: 'Synced' }).waitFor();
    const tomorrow = await page.evaluate(async () => (await import('/screening.mjs')).planDate(1));

    // ANM: acknowledge a flagged visit, then dictate and confirm the task.
    await click('supervisor');
    await page.locator('.welcome-choices summary').click();
    await page.locator('.welcome-menu input').fill('English');
    await page.locator('[data-language=en]').click();
    await page.locator('main .visitrow[data-id="seed-home-2"]').click();
    await click('markReviewed');
    await hear('Kal tak BP dobara check karo', 'yes');
    await click('speakTask');
    await page.locator('#sheetBody .task-form', { hasText: 'BP dobara check karo' }).waitFor();
    const assigned = await page.evaluate(
      async () => (await (await fetch('/api/visits', {
        headers: { 'X-Register': localStorage.getItem('saathi-space') },
      })).json()).find((v) => v.id === 'seed-home-2').followUp,
    );
    assert.equal(assigned.action, 'BP dobara check karo');
    assert.equal(assigned.due, tomorrow);

    // RCH entry sheet.
    await click('close');
    const [download] = await Promise.all([page.waitForEvent('download'), click('rch')]);
    const csv = fs.readFileSync(await download.path(), 'utf8');
    assert.match(csv, /^﻿"RCH ID","Woman name"/);
    assert.match(csv, /"Anita Kumari".*"148","94".*"Y".*"BP dobara check karo"/);

    // ASHA: hear the task list, then close the task by voice.
    await click('home');
    await page.evaluate(async () => {
      const { processWords } = await import('/voice/flow.mjs');
      await processWords('Mere kaam batao');
    });
    await page.locator('#toast', { hasText: 'Open follow-ups 1' }).waitFor();
    // Closed with no network: kept on the device, then sent on reconnect.
    await ctx.setOffline(true);
    await page.evaluate(async () => {
      const { processWords } = await import('/voice/flow.mjs');
      await processWords('Anita ka kaam ho gaya');
    });
    // Browser recognition needs the network, so the app asks her to tap.
    await page.locator('#toast', { hasText: 'Tap “Mark task complete”' }).waitFor();
    await click('completeTask');
    await page
      .locator('#sheetBody .task-form', { hasText: 'Saved on device, sends when connected' })
      .waitFor();
    await ctx.setOffline(false);
    await page.locator('.status', { hasText: 'Synced' }).waitFor();
    const closed = await page.evaluate(
      async () => (await (await fetch('/api/visits', {
        headers: { 'X-Register': localStorage.getItem('saathi-space') },
      })).json()).find((v) => v.id === 'seed-home-2').followUp,
    );
    assert.ok(closed.completedAt);
    assert.deepEqual(errors, []);
    console.log('PASS: spoken task assignment, RCH export, spoken task list, and a task closed offline then synced');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
