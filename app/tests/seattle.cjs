'use strict';
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { inspect, apply } = require('../engine.js');
const { pathToFileURL } = require('node:url');
const { join } = require('node:path');
const url = pathToFileURL(process.argv[2] || join(__dirname, '../index.html')).href + '#seattle';
// Starts transcribed in chronological order. The listing does not supply these OC choices.
const times = [
  [765, 995, 1185],
  [870, 1095],
  [765, 990, 1185],
  [765, 990, 1185],
  [765, 990, 1185],
  [975, 1185],
  [975, 1185],
];
const plan = {
  title: 'Seattle rehearsal',
  release: '2026-12-30',
  week: 1,
  length: 120,
  shows: times.flatMap((list, day) =>
    list.map((time) => ({ day, time, room: 1, oc: false, fixed: false })),
  ),
};
plan.shows[2].oc = plan.shows[2].fixed = plan.shows[4].oc = true;
// Independent enumeration. All starts are at least two hours apart. Keep Wednesday.
// A two-show answer must use Friday evening, Saturday or Sunday for the other start.
const slots = plan.shows.map((s) => s.day * 1440 + s.time);
assert(slots.slice(1).every((start, i) => start - slots[i] >= plan.length));
const reference = [];
for (let i = 0; i < slots.length; i++) {
  const { day, time } = plan.shows[i];
  if (
    (day === 2 && time >= 1080 && time <= 1380) ||
    ([3, 4].includes(day) && time >= 660 && time <= 1380)
  )
    reference.push(i);
}
const fit = reference.filter((i) => plan.shows[i].day === 3 && plan.shows[i].time > 1080);
assert.deepEqual(fit, [10]);
assert.deepEqual(reference, [7, 8, 9, 10, 11, 12, 13]);
const r = inspect(plan);
assert.deepEqual(
  r.alternatives.map((s) => s.i),
  reference,
);
for (const s of r.alternatives) {
  const next = apply(plan, { ...r.fix, add: [s] });
  assert(inspect(next).ready);
  assert.deepEqual(
    next.shows.flatMap((row, i) => (row.oc ? [i] : [])),
    [2, s.i],
  );
}
(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const p = await browser.newPage({ reducedMotion: 'reduce' });
    p.setDefaultTimeout(5000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('request', (req) => {
      if (req.url().startsWith('http')) errors.push(req.url());
    });
    p.on('dialog', (d) => d.accept());
    const click = (s) => p.locator(s).click();
    const fits = async () =>
      assert(
        await p.evaluate(
          () =>
            document.documentElement.scrollWidth <= innerWidth &&
            [...document.querySelectorAll('dialog[open]')].every(
              (d) => d.scrollWidth <= d.clientWidth + 1,
            ),
        ),
      );
    for (const width of [1280, 320, 390, 768]) {
      await p.setViewportSize({ width, height: 810 });
      await p.goto(url);
      await p.reload();
      await p.evaluate(() => document.fonts.ready);
      assert.equal(await p.locator('#choices button').count(), 7);
      assert.deepEqual(await p.evaluate(() => plan), plan);
      await fits();
      for (let i = 0; i < 7; i++) {
        const choice = p.locator('#choices button').nth(i);
        await choice.focus();
        await p.keyboard.press('Enter');
        assert.equal(await p.locator('#choices [aria-pressed=true]').count(), 1);
        assert.equal(await p.locator('#match.fits').count(), i === 3 ? 1 : 0);
        assert((await p.innerText('#changes')).includes(await choice.getAttribute('aria-label')));
      }
      await p.keyboard.press('Escape');
      assert.deepEqual(await p.evaluate(() => plan), plan);
      await click('#resolve');
      await p.locator('#choices button').nth(3).click();
      await click('#accept');
      await fits();
      assert.match(await p.innerText('#why'), /Saturday at 7:45 PM/);
      await click('#print');
      assert(await p.locator('#listing').isHidden());
      assert.match(await p.innerText('#report'), /simulated release/);
      await p.keyboard.press('Escape');
      await click('#undo');
      assert.deepEqual(await p.evaluate(() => plan), plan);
      await p.selectOption('#examples', '1');
      await click('#resolve');
      assert.equal(await p.locator('#choices button').count(), 3);
      await p.locator('#choices button').last().click();
      await click('#accept');
      assert.deepEqual(await p.evaluate(() => plan.shows.map((x) => x.oc)), [
        true,
        true,
        false,
        false,
        true,
      ]);
      await p.selectOption('#examples', '0');
      await click('#resolve');
      assert(await p.locator('#which').isHidden());
      await click('#accept');
      assert.match(await p.innerText('#why'), /Saturday at 2 PM/);
      console.log(width, 'Seattle and promise changes verified');
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
