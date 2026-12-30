'use strict';
const assert = require('node:assert/strict');
const { inspect, apply, date } = require('../engine.js');
function fixture(week = 1) {
  return {
    title: 'Tide 17',
    release: '2026-05-08',
    week,
    length: 120,
    shows: [
      [0, 1050],
      [0, 1140],
      [1, 840],
      [2, 570],
      [3, 1140],
    ].map(([day, time], i) => ({ day, time, room: i + 1, fixed: i === 0, oc: i <= 1 })),
  };
}
const p = fixture(),
  r = inspect(p);
assert.equal(r.conflicts[0].minutes, 30);
assert.equal(r.fix.extra, 0);
assert.deepEqual(
  apply(p, r.fix).shows.map((s) => s.oc),
  [true, false, true, false, false],
);
assert.equal(p.shows[1].oc, true);
p.shows[1].fixed = true;
assert.equal(inspect(p).fix.extra, 1);
p.shows.forEach((s) => (s.fixed = true));
assert.equal(inspect(p).fix, null);
const alt = fixture();
alt.shows[1].time = 1170;
assert(inspect(alt).pair);
alt.shows[1].time--;
assert.equal(inspect(alt).conflicts[0].minutes, 1);
alt.shows[1].room = 1;
assert.throws(() => inspect(alt), /overlap/);
alt.shows[1].time = 1170;
assert(inspect(alt).pair);
const late = fixture();
late.shows[0].time = 1380;
late.shows[1].day = 1;
late.shows[1].time = 30;
assert.equal(inspect(late).conflicts[0].minutes, 30);
assert.equal(
  date({ ...p, release: '2026-12-29' }, 3)
    .toISOString()
    .slice(0, 10),
  '2027-01-01',
);
for (const release of ['2025-12-31', '2026-02-29', '2026-04-31', '2026-01-00', 'invalid'])
  assert.throws(() => inspect({ ...p, release }));
for (const changes of [
  { week: 0 },
  { week: 2.1 },
  { title: ' ' },
  { length: 0 },
  { length: 481 },
  { shows: [] },
  { shows: Array(101).fill({}) },
])
  assert.throws(() => inspect({ ...p, ...changes }));
for (const changes of [{ day: 7 }, { time: 1440 }, { room: 0 }, { fixed: 0 }, { oc: '1' }])
  assert.throws(() => inspect({ ...p, shows: [{ ...p.shows[0], ...changes }] }));
// Independent minute grid. The release date here is a Friday.
for (const week of [1, 2, 3]) {
  const sample = fixture(week);
  for (let d = 0; d < 7; d++)
    for (let m = 0; m < 1440; m++) {
      const show = inspect({ ...sample, shows: [{ day: d, time: m, room: 1, oc: true, fixed: false }] })
        .shows[0];
      const expected =
        d === 0
          ? m >= 1080 && m <= 1380
          : d <= 2
            ? m >= 660 && m <= 1380
            : week >= 3 && m >= 1080 && m <= 1320;
      assert.equal(show.peak, expected);
    }
}
assert(inspect({ ...p, shows: [{ ...p.shows[0], time: 1079 }] }).edge);
// Each row may be off, on, fixed off or fixed on. Try every allowed rewrite,
// including ones the planner would never recommend. Rank by extra OC shows then edits.
const table = [['release_week', 'drafts', 'already_fit', 'same_count', 'additional_needed', 'no_fix']];
for (const week of [1, 2, 3]) {
  const counts = [0, 0, 0, 0];
  for (let code = 0; code < 1024; code++) {
    const plan = fixture(week);
    plan.shows.forEach((s, i) => {
      s.oc = !!(code & (1 << (2 * i)));
      s.fixed = !!(code & (2 << (2 * i)));
    });
    const before = JSON.stringify(plan);
    const valid = (b) =>
      week <= 2
        ? (b[1] && (b[2] || b[3] || b[4])) || (b[2] && (b[0] || b[3] || b[4]))
        : b[1] || b[2] || b[4];
    const cost = (b) =>
      Math.max(0, b.filter(Boolean).length - plan.shows.filter((s) => s.oc).length) * 10 +
      b.filter((v, i) => v !== plan.shows[i].oc).length;
    let min = Infinity;
    for (let j = 0; j < 32; j++) {
      const b = plan.shows.map((_, i) => !!(j & (1 << i)));
      if (valid(b) && !plan.shows.some((s, i) => s.fixed && s.oc !== b[i])) min = Math.min(min, cost(b));
    }
    const answer = inspect(plan);
    assert.equal(!!answer.pair, min === 0);
    assert.equal(!!answer.fix, min > 0 && min < Infinity);
    if (answer.fix) {
      if (answer.fix.add.length === 1) {
        const expected = plan.shows.flatMap((s, i) => {
          if (s.oc || s.fixed) return [];
          const chosen = plan.shows.map(
            (row, j) => j === i || (row.oc && !answer.fix.drop.some((old) => old.i === j)),
          );
          return valid(chosen) && cost(chosen) === min ? [i] : [];
        });
        assert.deepEqual(
          answer.alternatives.map((s) => s.i),
          expected,
        );
      }
      const next = apply(plan, answer.fix);
      const b = next.shows.map((s) => s.oc);
      assert(valid(b));
      assert.equal(cost(b), min);
      plan.shows.forEach((s, i) => {
        if (s.fixed) assert.deepEqual(s, next.shows[i]);
      });
    }
    assert.equal(before, JSON.stringify(plan));
    counts[min === 0 ? 0 : min === Infinity ? 3 : min >= 10 ? 2 : 1]++;
  }
  table.push([week, 1024, ...counts]);
}
console.log('30,240 minute checks and 3,072 fixed and editable drafts passed');
console.table(table);
if (process.argv.includes('--csv'))
  require('node:fs').writeFileSync(
    require('node:path').join(__dirname, 'matrix.csv'),
    table.map((row) => row.join(',')).join('\n') + '\n',
  );

// An extra OC screening right on a boundary must hold even an otherwise valid week.
for (const [week, day, endpoints] of [
  [1, 0, [1079, 1381]],
  [2, 1, [659, 1381]],
  [3, 3, [1079, 1321]],
]) {
  for (const time of endpoints) {
    const plan = fixture(week);
    plan.shows[2].oc = true;
    plan.shows.push({ day, time, room: 6, fixed: true, oc: true });
    assert(inspect(plan).pair);
    assert.equal(inspect(plan).ready, false);
    plan.shows.at(-1).oc = false;
    assert.equal(inspect(plan).ready, true);
  }
}
console.log('All six boundary holds passed');

// A proposed repair must never introduce its own boundary hold.
const warning = fixture();
warning.shows[0].fixed = false;
warning.shows[0].oc = false;
warning.shows[0].time = 1079;
warning.shows[1].time = 1260;
const safeFix = inspect(warning).fix;
assert.equal(safeFix.add[0].day, 1);
assert(inspect(apply(warning, safeFix)).ready);
warning.shows[0].oc = true;
warning.shows[1].oc = false;
assert.equal(inspect(warning).fix, null);
console.log('Automatic repair avoids boundary holds');
