const { chromium } = require('playwright'),
  assert = require('node:assert/strict'),
  fs = require('node:fs');
const url = require('node:url').pathToFileURL(
  process.argv[2] || require('node:path').join(__dirname, '../index.html'),
).href;
(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const width of [1280, 320, 390, 768, 1024, 1600]) {
      const p = await browser.newPage({ viewport: { width, height: 820 }, reducedMotion: 'reduce' });
      p.setDefaultTimeout(4200);
      const issues = [];
      p.on('pageerror', (e) => issues.push(e.message));
      p.on('request', (r) => {
        if (r.url().startsWith('http')) issues.push(r.url());
      });
      const q = (s) => p.locator(s),
        text = (s) => q(s).innerText(),
        tap = (s) => q(s).click(),
        esc = () => p.keyboard.press('Escape');
      const fits = async () => {
        const visible = await p.evaluate(() => {
          const panel = document.querySelector('dialog[open]') || document.body;
          return [
            panel.innerText,
            ...[...panel.querySelectorAll('input:not([type=file])')].map((i) => i.value),
          ].join(' ');
        });
        assert.doesNotMatch(visible, /[—–\/]|(?:^|\s)0\d+\b|:00 [AP]M/);
        assert(
          await p.evaluate(
            () =>
              document.documentElement.scrollWidth <= innerWidth &&
              [...document.querySelectorAll('dialog[open]')].every(
                (d) => d.scrollWidth <= d.clientWidth + 1,
              ),
          ),
          width + ' layout',
        );
      };
      p.on('dialog', (d) => d.accept());
      await p.goto(url);
      await p.evaluate(() => document.fonts.ready);
      await fits();
      assert.match(await text('#why'), /30 minutes/);
      assert.doesNotMatch(await text('body'), /[—–\/]|(?:^|\s)0\d+\b/);
      assert(await q('.show').first().isDisabled());
      await tap('#print');
      assert(await q('#listing').isHidden());
      assert.match(await text('#report'), /Hold the listings/);
      await esc();
      await tap('#rules');
      await fits();
      await esc();
      await tap('#resolve');
      await fits();
      assert.match(await text('#changes'), /Saturday at 2 PM/);
      await esc();
      assert.equal(await q('.show[aria-pressed=true]').count(), 2);
      await q('.show').nth(1).focus();
      await p.keyboard.press('Enter');
      assert.match(await text('#outcome'), /One more/);
      await q('.show').nth(4).click();
      assert.match(await text('#outcome'), /Neither start/);
      await tap('#reset');
      await tap('#resolve');
      await tap('#accept');
      assert.match(await text('#outcome'), /Two shows count/);
      await tap('#resolve');
      await fits();
      assert.match(await text('#report'), /Removed draft OC/);
      assert.match(await text('#report pre'), /Sat, May 9/);
      // Exercise both clipboard paths without modifying the tester's clipboard.
      await p.evaluate(() =>
        Object.defineProperty(navigator, 'clipboard', {
          configurable: true,
          value: {
            writeText: async (s) => {
              window.lastCopy = s;
            },
          },
        }),
      );
      await tap('#listing');
      assert.equal(await p.evaluate(() => window.lastCopy), await q('#report pre').textContent());
      await p.evaluate(() => {
        navigator.clipboard.writeText = async () => {
          throw Error('Denied');
        };
      });
      await tap('#listing');
      assert.match(await text('#saved'), /manually/);
      const [dl] = await Promise.all([p.waitForEvent('download'), tap('#save')]);
      const saved = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
      assert.equal(saved.shows[2].oc, true);
      await p.emulateMedia({ media: 'print' });
      assert.match(await text('#printable'), /Draft listings/);
      await p.emulateMedia({ media: 'screen' });
      await esc();
      await tap('#undo');
      assert.match(await text('#outcome'), /Only one/);
      await q('#examples').selectOption('1');
      await tap('#resolve');
      assert.match(await text('#reason'), /1 additional/);
      await tap('#accept');
      assert.equal(await q('.show[aria-pressed=true]').count(), 3);
      await q('#examples').selectOption('2');
      await tap('#resolve');
      await tap('#accept');
      assert.match(await text('#why'), /Tuesday/);
      await tap('#edit');
      await fits();
      await q('#file').setInputFiles({
        name: 'bad.json',
        mimeType: 'application/json',
        buffer: Buffer.from('{}'),
      });
      await q('#error')
        .getByText(/valid dates/)
        .waitFor();
      await q('#file').setInputFiles({
        name: 'ok.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(saved)),
      });
      await p.waitForFunction(() => document.querySelector('#name').value === 'Tide 17');
      await q('#release').fill('2026-04-31');
      await tap('#form .primary');
      assert.match(await text('#error'), /real release/);
      await q('#release').fill('2026-05-08');
      await q('.editrow input[type=number]').nth(1).fill('1');
      await tap('#form .primary');
      assert.match(await text('#error'), /overlapping/);
      await q('.editrow input[type=number]').nth(1).fill('2');
      await q('#name').fill('<img src=x onerror=alert(1)>');
      await tap('#add');
      await q('.editrow button').last().click();
      await tap('#form .primary');
      await fits();
      assert.equal(await q('#film img').count(), 0);
      assert.match(await text('#outcome'), /Two shows count/);
      await tap('#print');
      await fits();
      await esc();
      await tap('#edit');
      await q('#name').fill('W'.repeat(60));
      await q('#release').fill('2026-12-30');
      await q('#length').fill('4');
      await tap('#form .primary');
      await fits();
      await tap('#print');
      await fits();
      await esc();
      await p.reload();
      await tap('#resolve');
      await tap('#accept');
      await tap('#edit');
      assert.equal(await q('#release').inputValue(), 'May 8, 2026');
      const second = q('.editrow').nth(1);
      const time = second.locator('input[type=text]');
      await time.fill('13:78 PM');
      await tap('#form .primary');
      assert(await time.evaluate((i) => !i.validity.valid));
      await time.fill('5:59 PM');
      await second.locator('select').last().selectOption('1');
      await tap('#form .primary');
      await fits();
      assert.match(await text('#outcome'), /boundary/);
      await tap('#print');
      assert(await q('#listing').isHidden());
      assert.equal(await q('#report pre').count(), 0);
      assert.match(await text('#report'), /check boundary/);
      await esc();
      await tap('#resolve');
      await time.fill('12 am');
      await tap('#form .primary');
      assert.match(await text('#shows'), /12 AM to 2 AM/);
      await tap('#edit');
      await time.fill('12 PM');
      await q('#release').fill('April 31, 2026');
      await tap('#form .primary');
      assert.match(await text('#error'), /real release/);
      await q('#release').fill('May 8, 2026');
      await tap('#form .primary');
      assert.match(await text('#shows'), /12 PM to 2 PM/);
      await fits();
      assert.deepEqual(issues, []);
      await p.close();
      console.log(width, 'passed');
    }
  } finally {
    await browser.close();
  }
})();
