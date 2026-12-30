'use strict';
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { pathToFileURL } = require('node:url');
const root = join(__dirname, '..');
const url = (f) => pathToFileURL(join(root, f)).href;
const expected = {
  opening: [0, 2],
  promises: [0, 1, 2],
  touching: [0, 1],
  overnight: [0, 2],
  weekday: [3],
  locked: null,
  boundary: null,
};
(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await browser.newPage(),
      app = await browser.newPage();
    const issues = [];
    for (const p of [page, app]) {
      p.on('pageerror', (e) => issues.push(e.message));
      p.on('request', (req) => {
        if (req.url().startsWith('http')) issues.push(req.url());
      });
      p.setDefaultTimeout(5000);
    }
    await page.goto(url('Examples.html'));
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await page.locator('option').count(), Object.keys(expected).length);
    for (const width of [320, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 820 });
      for (const [name, want] of Object.entries(expected)) {
        await page.selectOption('#choose', name);
        assert(await page.locator('#check.ok').isVisible(), name);
        assert(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          name + ' at ' + width,
        );
        assert.doesNotMatch(await page.locator('body').innerText(), /[—–\/]|(?:^|\s)0\d+\b/);
        if (width !== 1280) continue;
        const [download] = await Promise.all([page.waitForEvent('download'), page.click('#download')]);
        const file = await download.path();
        const plan = JSON.parse(readFileSync(file, 'utf8'));
        assert.deepEqual(plan, JSON.parse(readFileSync(join(root, 'examples', name + '.json'), 'utf8')));
        await app.goto(url('index.html'));
        await app.click('#edit');
        await app.setInputFiles('#file', file);
        await app.waitForFunction(
          () =>
            document.querySelector('#add').disabled === false &&
            document.querySelector('#file').files.length === 0,
        );
        await app.waitForFunction(
          (p) =>
            [...document.querySelectorAll('.editrow')].every((row, i) => {
              const [d, t, r, s] = row.querySelectorAll('select,input');
              const a = p.shows[i];
              const h = Math.floor(a.time / 60);
              const v =
                (h % 12 || 12) +
                (a.time % 60 ? ':' + String(a.time % 60).padStart(2, '0') : '') +
                (h < 12 ? ' AM' : ' PM');
              return (
                +d.value === a.day &&
                t.value === v &&
                +r.value === a.room &&
                +s.value === 2 * Number(a.fixed) + Number(a.oc)
              );
            }),
          plan,
        );
        await app.click('#form .primary');
        assert.match(await app.innerText('#context'), /Local draft/);
        if (want) {
          if ((await app.innerText('#resolve')) === 'Preview a fix') {
            await app.click('#resolve');
            await app.click('#accept');
          }
          assert.equal(await app.innerText('#resolve'), 'Review listings');
          const actual = await app
            .locator('.show')
            .evaluateAll((items) =>
              items.flatMap((s, i) => (s.getAttribute('aria-pressed') === 'true' ? [i] : [])),
            );
          assert.deepEqual(actual, want);
        } else {
          assert.equal(await app.innerText('#resolve'), 'Review times');
          assert.match(await app.innerText('#outcome'), name === 'boundary' ? /boundary/ : /Only one/);
        }
        await app.click('#print');
        assert.equal(await app.locator('#listing').isVisible(), !!want);
        const [exported] = await Promise.all([app.waitForEvent('download'), app.click('#save')]);
        const saved = JSON.parse(readFileSync(await exported.path(), 'utf8'));
        assert.deepEqual(saved, {
          ...plan,
          shows: plan.shows.map((s, i) => ({ ...s, oc: want ? want.includes(i) : s.oc })),
        });
        console.log(name, 'round trip passed');
      }
    }
    assert.deepEqual(issues, []);
    console.log('All cases passed at four widths');
  } finally {
    await browser.close();
  }
})();
