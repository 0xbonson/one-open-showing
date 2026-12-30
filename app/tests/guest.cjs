'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { guestTimes } = require('../engine.js');
const url = require('node:url').pathToFileURL(
  process.argv[2] || require('node:path').join(__dirname, '../index.html'),
).href;
// An independent reference in quarter-hour slots. Each interval includes the full running time.
const options = [
  [2, 79],
  [3, 51],
  [3, 66],
  [3, 79],
  [4, 51],
  [4, 66],
  [4, 79],
].map(([day, start], i) => ({ day, time: start * 15, i }));
const screenings = options.map(
  (s) => new Set(Array.from({ length: 8 }, (_, i) => s.day * 96 + s.time / 15 + i)),
);
let windows = 0;
for (let day = 0; day < 7; day++) {
  for (let start = 0; start < 96; start++) {
    const available = new Set();
    for (let end = start + 1; end <= 128; end++) {
      available.add(day * 96 + end - 1);
      const expected = screenings.flatMap((film, i) =>
        [...film].every((t) => available.has(t)) ? [i] : [],
      );
      assert.deepEqual(
        guestTimes(options, 120, day, 15 * start, 15 * end).map((s) => s.i),
        expected,
      );
      windows++;
    }
  }
}
assert.equal(windows, 54096);
assert.throws(() => guestTimes(options, 120, 1, 600, 600));
assert.throws(() => guestTimes(options, 120, 5, 600, 590));
const nextMorning = [
  { day: 2, time: 15 },
  { day: 3, time: 15 },
];
assert.deepEqual(guestTimes(nextMorning, 60, 1, 1380, 1515), nextMorning.slice(0, 1));
assert.deepEqual(guestTimes(nextMorning, 60, 1, 1380, 1514), []);
assert.deepEqual(guestTimes(nextMorning, 60, 6, 1380, 1515), []);
const late = [{ day: 1, time: 1397 }];
assert.deepEqual(guestTimes(late, 83, 1, 1397, 1480), late);
assert.deepEqual(guestTimes(late, 83, 1, 1397, 1479), []);
assert.deepEqual(guestTimes(late, 83, 1, 1398, 1480), []);
console.log(windows, 'quarter-hour windows, exact endpoints and overnight checks passed');
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  try {
    const p = await b.newPage({ reducedMotion: 'reduce' });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('request', (r) => {
      if (/^http/.test(r.url())) errors.push('remote request');
    });
    p.on('dialog', (d) => d.accept());
    p.setDefaultTimeout(4000);
    const choose = (id, value) => p.selectOption('#' + id, String(value));
    const exit = () => p.keyboard.press('Escape');
    const test = async (selector, regex) => assert.match(await p.innerText(selector), regex);
    const click = (s) => p.locator(s).click();
    for (const width of [320, 390, 768, 1280]) {
      await p.setViewportSize({ width, height: 810 });
      await p.goto(url + '#seattle');
      await p.reload();
      await p.evaluate(() => document.fonts.ready);
      const before = await p.evaluate(() => JSON.stringify(plan));
      assert.equal(await p.locator('.available').count(), 1);
      await test('#feedback', /wrong day/);
      await p.locator('#choices .available').first().click();
      await test('#feedback', /15 minutes to spare/);
      await choose('leave', 1290);
      await test('#feedback', /15 minutes too late/);
      assert.equal(await p.locator('.available').count(), 0);
      assert.equal(await p.locator('#choices button').count(), 7);
      await test('#accept', /timing only/);
      await choose('leave', 1305);
      await test('#feedback', /exactly on time/);
      await choose('arrival', 1200);
      await test('#feedback', /before arrival/);
      await choose('leave', 1200);
      assert(await p.isDisabled('#accept'));
      await choose('arrival', 720);
      await choose('leave', 1320);
      assert.equal(await p.locator('.available').count(), 3);
      await choose('guestDay', 4);
      assert.equal(await p.locator('.available').count(), 3);
      assert(
        await p.evaluate(
          () =>
            document.querySelector('#preview').scrollWidth <=
            document.querySelector('#preview').clientWidth + 1,
        ),
      );
      await p.locator('#choices .available').first().click();
      await test('#changes', /Sunday at 12:45 PM/);
      await exit();
      assert.equal(await p.evaluate(() => JSON.stringify(plan)), before);
      await click('#resolve');
      await p.locator('#choices .available').first().click();
      await click('#accept');
      await test('#why', /Saturday at 7:45 PM/);
      await click('#print');
      const [file] = await Promise.all([p.waitForEvent('download'), click('#save')]);
      const data = JSON.parse(fs.readFileSync(await file.path(), 'utf8'));
      assert.equal(data.rehearsal, true);
      assert.deepEqual(Object.keys(data).sort(), [
        'length',
        'rehearsal',
        'release',
        'shows',
        'title',
        'week',
      ]);
      assert.deepEqual(
        data.shows.map((s) => s.time),
        JSON.parse(before).shows.map((s) => s.time),
      );
      await exit();
      await click('#edit');
      await p.fill('#name', 'Revised');
      await click('#form .primary');
      await click('#print');
      assert(await p.isHidden('#listing'));
      await test('#report', /practice file/);
      await exit();
      await p.selectOption('#examples', '0');
      await click('#edit');
      await p.setInputFiles('#file', await file.path());
      await p.waitForSelector('#training');
      await click('#form .primary');
      await click('#print');
      assert(await p.isHidden('#listing'));
      await exit();
      await p.selectOption('#examples', '1');
      await click('#resolve');
      await click('#compareGuest');
      await choose('guestDay', 3);
      await choose('arrival', 1080);
      await choose('leave', 1260);
      await p.locator('#choices .available').first().click();
      await test('#feedback', /exactly on time/);
      await click('#accept');
      assert.equal(await p.locator('.show[aria-pressed=true]').count(), 3);
      await click('#print');
      assert(await p.isVisible('#listing'));
      await exit();
      console.log(width, 'guest changes, cancel, export, edit, reload and fixed promises passed');
    }
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})();
