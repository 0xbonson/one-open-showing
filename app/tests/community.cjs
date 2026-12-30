'use strict';
const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os'),
  assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright'),
  Week = require('../engine.js'),
  Audience = require('../audience.js'),
  sample = require('../samples.js'),
  service = require('../service.cjs');
const { plan, responses } = Audience.simulation(sample);
const summary = Audience.compare(plan, responses);
assert.equal(summary.now, 4);
assert.equal(summary.choices.length, 14);
for (const proposal of summary.choices) {
  const next = Audience.draft(summary, proposal.id);
  assert(Week.inspect(next).ready);
  assert.deepEqual(
    next.shows.map((s) => s.time),
    plan.shows.map((s) => s.time),
  );
  assert(next.shows[2].oc);
  const include = (p, v) =>
    p.shows.some((s) => s.oc && s.day === v.day && v.arrival <= s.time && s.time + p.length <= v.leave);
  const count = responses.filter((v) => include(next, v)).length;
  const lost = responses.filter((v) => include(plan, v) && !include(next, v)).length;
  assert.equal(
    proposal.missed.reduce((a, b) => a + b),
    responses.length - count,
  );
  assert.equal(proposal.covered, count);
  assert.equal(proposal.lost, lost);
  assert.equal(proposal.gained, count - 4 + lost);
}
assert.throws(() => Audience.compare(plan, [{ ...responses[0], name: 'extra' }]));
assert.throws(() => Audience.compare(plan, Array(501).fill(responses[0])));
const ready = Audience.draft(summary, 'move-10');
assert.equal(Audience.compare(ready, responses).choices[0].id, 'keep');
assert.equal(
  Audience.compare(sample(1), []).choices.some((c) => c.remove !== null),
  false,
);
assert.equal(Audience.compare(sample(0), []).choices.length, 2);
assert.throws(() => Audience.draft(summary, 'move-70'));
console.log('14 candidate plans, exact coverage, locked times and validation passed');
(async () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'cinema-'));
  const file = path.join(folder, 'pilot.db');
  let store = service.open(file);
  const first = store.create(plan),
    second = store.create(plan);
  store.close();
  store = service.open(file);
  const srv = service.server(store);
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const base = 'http://127.0.0.1:' + srv.address().port;
  const b = await chromium.launch({ channel: 'chrome' });
  try {
    const request = async (key, method, route, value) => {
      const r = await fetch(base + '/v1/' + route, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
        body: JSON.stringify(value),
      });
      return [r.status, await r.json()];
    };
    assert.equal((await request('', 'GET', 'week'))[0], 401);
    assert.equal((await request(first.guest, 'POST', 'decision', {}))[0], 403);
    assert.equal(
      (await request(first.guest, 'POST', 'responses', { ...responses[0], phone: 'private' }))[0],
      400,
    );
    assert.equal((await request(first.staff, 'POST', 'responses', responses[0]))[0], 403);
    assert.equal((await request(first.guest, 'DELETE', 'week'))[0], 403);
    assert.equal((await fetch(base + '/audience.sqlite')).status, 404);
    const errors = [];
    const page = async (width = 1280) => {
      const p = await b.newPage({ viewport: { width, height: 850 }, reducedMotion: 'reduce' });
      p.setDefaultTimeout(5500);
      p.on('pageerror', (e) => errors.push(e.message));
      p.on('dialog', (d) => d.accept());
      return p;
    };
    const fits = async (p) =>
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const ui = pathToFileURL(process.argv[2] || path.join(__dirname, '../community.html')).href;
    for (const w of [320, 390, 768, 1280]) {
      const p = await page(w);
      await p.goto(ui);
      await p.evaluate(() => document.fonts.ready);
      const click = (s) => p.locator(s).click();
      assert.match(await p.innerText('#score'), /6 of 12 fit, 3 lose/);
      await fits(p);
      await click('#add');
      assert.match(await p.innerText('#score'), /9 of 12/);
      const [download] = await Promise.all([p.waitForEvent('download'), click('#download')]);
      const saved = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
      assert.deepEqual(saved, Audience.draft(summary, 'add-10'));
      await click('#record');
      await fits(p);
      assert.equal(await p.locator('#times p').count(), 3);
      await click('[data-view=desk]');
      await click('#move');
      await click('[data-view=notice]');
      assert.equal(await p.locator('#times p').count(), 0);
      await click('[data-view=pilot]');
      await fits(p);
      assert.match(await p.innerText('#economics'), /20 extra tickets/);
      await p.fill('#credit', '31');
      assert.match(await p.innerText('#economics'), /7 extra tickets/);
      await click('[data-view=guest]');
      await fits(p);
      await p.selectOption('#leave', '1020');
      assert(await p.isDisabled('#submit'));
      await p.selectOption('#leave', '1290');
      assert.match(await p.innerText('#personal'), /No full/);
      await click('#submit');
      await click('[data-view=desk]');
      assert.match(await p.innerText('#premise'), /of 13/);
      await p.setInputFiles('#file', await download.path());
      await p.waitForFunction(() => document.querySelector('#premise').textContent.includes('of 0'));
      await click('#planner');
      await click('#edit');
      await p.setInputFiles('#file', await download.path());
      await p.waitForSelector('#training');
      await click('#form .primary');
      assert.equal(await p.locator('.show[aria-pressed=true]').count(), 3);
      await p.close();
      console.log(w, 'costs, forms, layout, download and planner round trip passed');
    }
    const guest = await page(390),
      staff = await page();
    await staff.goto(base + '/community.html#' + first.staff);
    await guest.goto(base + '/community.html#' + first.guest);
    await guest.waitForSelector('#form');
    await staff.waitForSelector('#desk');
    assert(await guest.isHidden('[data-view=desk]'));
    assert(await staff.isHidden('[data-view=guest]'));
    await guest.click('#submit');
    await guest.waitForSelector('#again');
    assert.equal((await request(first.staff, 'POST', 'decision', { total: 0, id: 'add-10' }))[0], 409);
    assert.equal((await request(second.staff, 'GET', 'week'))[1].total, 0);
    const pub = (await request(first.guest, 'GET', 'week'))[1];
    assert.equal(pub.counts, undefined);
    assert.equal(pub.plan.shows[0].oc, undefined);
    await staff.click('#refresh');
    await staff.waitForFunction(() => document.querySelector('#premise').innerText.includes('of 1'));
    await staff.click('#add');
    await staff.click('#record');
    await staff.waitForSelector('#times p');
    await staff.click('[data-view=desk]');
    for (const id of ['time', 'move', 'add']) assert(await staff.isDisabled('#' + id));
    const [decisionFile] = await Promise.all([staff.waitForEvent('download'), staff.click('#download')]);
    assert.deepEqual(
      JSON.parse(fs.readFileSync(await decisionFile.path(), 'utf8')),
      Audience.draft(summary, 'add-10'),
    );
    await staff.reload();
    await staff.waitForSelector('#desk');
    assert(await staff.isDisabled('#time'));
    assert.equal(await staff.inputValue('#time'), '10');
    assert.equal(await staff.getAttribute('#add', 'aria-pressed'), 'true');
    await guest.click('[data-view=notice]');
    await guest.click('#check');
    await guest.waitForSelector('#times p');
    assert.equal(await guest.locator('#times p').count(), 3);
    assert.equal((await request(first.guest, 'POST', 'responses', responses[0]))[0], 409);
    await guest.evaluate(() => navigator.serviceWorker.ready);
    const urls = await guest.evaluate(async () => {
      const names = await caches.keys();
      return (await (await caches.open(names[0])).keys()).map((r) => r.url);
    });
    assert(urls.every((u) => !u.includes('/v1/') && !u.includes('#')));
    assert(urls.length > 20);
    await guest.goto(base + '/community.html');
    await guest.context().setOffline(true);
    await guest.reload();
    await guest.waitForSelector('#desk');
    await guest.context().setOffline(false);
    assert.equal((await request(first.staff, 'DELETE', 'week'))[0], 200);
    assert.equal((await request(first.guest, 'GET', 'week'))[0], 401);
    assert.deepEqual(errors, []);
    console.log(
      'SQLite persistence, two isolated venues, guest and staff roles, concurrency, privacy, closure, deletion and offline PWA passed',
    );
  } finally {
    await b.close();
    srv.close();
    store.close();
    fs.rmSync(folder, { recursive: true, force: true });
  }
})();
