'use strict';
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const url = require('node:url').pathToFileURL(
  process.argv[2] || require('node:path').join(__dirname, '../index.html'),
).href;

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const width of [390, 1280]) {
      for (const reducedMotion of ['no-preference', 'reduce']) {
        const p = await browser.newPage({ viewport: { width, height: 840 }, reducedMotion });
        const errors = [];
        p.on('pageerror', (e) => errors.push(e.message));
        await p.goto(url);
        await p.evaluate(() => document.fonts.ready);
        const animated = reducedMotion === 'no-preference';
        const transitions = await p.evaluate(() => {
          const draft = document.querySelector('.show:nth-child(2)');
          draft.focus();
          const thumb = draft.querySelector('.switch i');
          const before = thumb.getBoundingClientRect().left;
          draft.click();
          const moving = thumb.getAnimations().some((a) => a.transitionProperty === 'left');
          document.getAnimations().forEach((a) => a.finish());
          const after = thumb.getBoundingClientRect().left;
          for (let n = 0; n < 9; n++) draft.click();
          document.getAnimations().forEach((a) => a.finish());
          return [
            moving,
            before > after,
            document.activeElement === draft,
            draft.getAttribute('aria-pressed'),
          ];
        });
        assert.deepEqual(transitions, [animated, true, true, 'true']);
        await p.evaluate(() => document.getElementById('undo').click());
        await p.evaluate(() => document.getElementById('reset').click());
        const move = await p.evaluate(() => {
          const get = (id) => document.getElementById(id);
          document.getAnimations().forEach((a) => a.finish());
          get('resolve').click();
          const opening = document.getAnimations().some((a) => a.animationName === 'open');
          document.getAnimations().forEach((a) => a.finish());
          get('accept').click();
          const transfer = document.getAnimations().find((a) => a.id === 'handoff');
          const movesDown = transfer
            ? transfer.effect.getKeyframes()[0].transform.startsWith('translateY(-')
            : false;
          document.getAnimations().forEach((a) => a.finish());
          return [opening, movesDown, document.activeElement.id, get('outcome').innerText];
        });
        assert.deepEqual(move, [animated, animated, 'resolve', 'Two shows count.']);
        await p.reload();
        await p.evaluate(() => document.fonts.ready);
        const posters = await p.evaluate(async () => {
          const select = document.getElementById('examples');
          for (const i of [1, 2, 3, 0]) {
            select.value = i;
            select.dispatchEvent(new Event('change'));
          }
          const count = document.querySelectorAll('.outgoing').length;
          document.getAnimations().forEach((a) => a.finish());
          await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
          return [
            count,
            document.querySelectorAll('.outgoing').length,
            document.getElementById('film').innerText,
          ];
        });
        assert.deepEqual(posters, [animated ? 1 : 0, 0, 'Tide 17']);
        assert.deepEqual(errors, []);
        console.log(width, reducedMotion, 'focus, switches, handoff, rapid input and poster verified');
        await p.close();
      }
    }
  } finally {
    await browser.close();
  }
})();
