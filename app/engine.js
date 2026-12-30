'use strict';
const Week = (() => {
  const dayMs = 86400000;
  function date(plan, offset = 0) {
    return new Date(Date.parse(plan.release + 'T00:00:00Z') + ((plan.week - 1) * 7 + offset) * dayMs);
  }
  function valid(condition, msg) {
    if (!condition) throw new Error(msg);
  }
  function check(p) {
    valid(
      p &&
        typeof p.title === 'string' &&
        p.title.trim() &&
        !/[\u0000-\u001f\u007f]/.test(p.title) &&
        p.title.length <= 60,
      'Enter a film title of up to 60 characters.',
    );
    valid(
      typeof p.release === 'string' &&
        /^20\d\d-\d\d-\d\d$/.test(p.release) &&
        Number.isFinite(Date.parse(p.release)) &&
        new Date(p.release).toISOString().slice(0, 10) === p.release,
      'Use a real release date such as May 8, 2026.',
    );
    valid(p.rehearsal === undefined || typeof p.rehearsal === 'boolean', 'Check the rehearsal flag.');
    valid(Number.isInteger(p.week) && p.week >= 1 && p.week <= 52, 'Enter a release week from 1 to 52.');
    valid(date(p) >= new Date('2026-01-01'), 'Choose a week beginning on or after January 1, 2026.');
    valid(
      Number.isInteger(p.length) && p.length >= 1 && p.length <= 480,
      'Enter a run time from 1 to 480 minutes.',
    );
    valid(
      Array.isArray(p.shows) && p.shows.length >= 1 && p.shows.length <= 100,
      'Use between 1 and 100 shows for one week.',
    );
    for (const [i, s] of p.shows.entries()) {
      valid(
        s &&
          Number.isInteger(s.day) &&
          s.day >= 0 &&
          s.day <= 6 &&
          Number.isInteger(s.time) &&
          s.time >= 0 &&
          s.time < 1440 &&
          Number.isInteger(s.room) &&
          s.room >= 1 &&
          s.room <= 999 &&
          typeof s.oc === 'boolean' &&
          typeof s.fixed === 'boolean',
        'Check the day, time, room and status of show ' + (i + 1) + '.',
      );
    }
  }
  function windowFor(day, week) {
    if (day === 0 || day === 6) return [659, 1381];
    if (day === 5) return [1079, 1381];
    return week > 2 ? [1079, 1321] : null;
  }
  function overlap(a, b) {
    return Math.max(0, Math.min(a.end, b.end) - Math.max(a.start, b.start));
  }
  function inspect(plan) {
    check(plan);
    const shows = plan.shows
      .map((s, i) => {
        const start = s.day * 1440 + s.time;
        const slot = windowFor(date(plan, s.day).getUTCDay(), plan.week);
        return {
          ...s,
          i,
          start,
          end: start + plan.length,
          peak: !!slot && s.time > slot[0] && s.time < slot[1],
          edge: !!slot && slot.includes(s.time),
        };
      })
      .sort((a, b) => a.start - b.start || a.room - b.room);
    const early = plan.week <= 2;
    const selected = shows.filter((s) => s.oc);
    const conflicts = [];
    for (const [i, a] of shows.entries())
      for (const b of shows.slice(i + 1)) {
        if (b.start >= a.end) break;
        valid(
          a.room !== b.room,
          'Room ' + a.room + ' has overlapping shows. Change the room or start time.',
        );
        if (a.oc && b.oc) conflicts.push({ a, b, minutes: overlap(a, b) });
      }
    // Enumerate witnesses for this week's target. Never move a showtime or a fixed label.
    const candidates = [];
    for (const a of shows) {
      if (!a.peak) continue;
      if (!early) candidates.push([a]);
      else for (const b of shows) if (!overlap(a, b)) candidates.push([a, b]);
    }
    const pair = candidates.find((group) => group.every((s) => s.oc));
    let fix = null;
    const edge = selected.some((s) => s.edge);
    if (!pair && !edge) {
      for (const group of candidates) {
        const add = group.filter((s) => !s.oc);
        if (add.some((s) => s.fixed || s.edge)) continue;
        const drop = selected.filter((s) => !s.fixed && !group.includes(s)).slice(0, add.length);
        const extra = add.length - drop.length;
        const cost = add.length + drop.length;
        if (!fix || extra < fix.extra || (extra === fix.extra && cost < fix.cost))
          fix = { add, drop, extra, cost };
      }
    }
    // Keep the same draft removal and cost. Only the added screening varies.
    const alternatives = [];
    if (fix && fix.add.length === 1) {
      const kept = selected.filter((s) => !fix.drop.includes(s));
      for (const s of shows) {
        if (s.fixed || s.oc || s.edge) continue;
        const works = early ? kept.some((k) => (k.peak || s.peak) && !overlap(k, s)) : s.peak;
        if (works) alternatives.push(s);
      }
    }
    return { shows, selected, pair, conflicts, fix, alternatives, early, edge, ready: !!pair && !edge };
  }
  function apply(p, fix) {
    const change = new Set([...fix.add, ...fix.drop].map((s) => s.i));
    return { ...p, shows: p.shows.map((s, i) => (change.has(i) && !s.fixed ? { ...s, oc: !s.oc } : s)) };
  }
  // This compares the proposed new shows only. A guest's availability never changes the timing rules.
  function guestTimes(options, length, day, arrival, leave) {
    valid(Number.isInteger(day) && day >= 0 && day <= 6, 'Choose a day in this week.');
    valid(
      Number.isInteger(arrival) &&
        arrival >= 0 &&
        arrival < 1440 &&
        Number.isInteger(leave) &&
        leave > arrival &&
        leave <= 1920,
      'Choose a departure after arrival.',
    );
    return options.filter((s) => {
      const start = (s.day - day) * 1440 + s.time;
      return start >= arrival && start + length <= leave;
    });
  }
  return { inspect, apply, date, guestTimes };
})();
if (typeof module !== 'undefined') module.exports = Week;
