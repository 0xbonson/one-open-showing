'use strict';
const Audience = ((week) => {
  const barriers = ['Ride home', 'Work hours', 'Care duties', 'Other or prefer not to say'];
  function check(ok, message) {
    if (!ok) throw Error(message);
  }
  function cleanPlan(input) {
    week.inspect(input);
    const { title, release, length, shows, week: number } = input;
    return {
      title,
      release,
      length,
      week: number,
      shows: shows.map(({ day, time, room, fixed, oc }) => ({ day, time, room, fixed, oc })),
      ...(input.rehearsal ? { rehearsal: true } : {}),
    };
  }
  function validate(v) {
    check(
      v &&
        typeof v === 'object' &&
        Object.keys(v).length === 4 &&
        Number.isInteger(v.barrier) &&
        barriers[v.barrier],
      'Choose a barrier and a valid time window.',
    );
    week.guestTimes([], 1, v.day, v.arrival, v.leave);
    return v;
  }
  function compare(input, responses) {
    const plan = cleanPlan(input),
      r = week.inspect(plan);
    check(!r.edge, 'Review the boundary time in the planner first.');
    check(
      r.ready || r.fix?.add.length === 1,
      'Use the planner first. This comparison needs a week that passes or can be fixed with one new captioned show.',
    );
    check(Array.isArray(responses) && responses.length <= 500, 'Use up to 500 responses.');
    const counts = barriers.map(() => 0);
    const masks = responses.map((entry) => {
      const v = validate(entry);
      counts[v.barrier]++;
      return new Set(week.guestTimes(r.shows, plan.length, v.day, v.arrival, v.leave).map((s) => s.i));
    });
    const base = masks.map((set) => r.selected.some((s) => set.has(s.i)));
    const now = base.filter(Boolean).length;
    const drop = r.fix?.drop || [];
    const slots = r.ready ? r.shows.filter((s) => !s.oc && !s.fixed && !s.edge) : r.alternatives;
    const choices = [];
    function proposal(id, add, removed) {
      const keep = r.selected.filter((s) => !removed.includes(s));
      let gained = 0,
        lost = 0;
      const missed = counts.map(() => 0);
      masks.forEach((set, i) => {
        const fit = keep.some((s) => set.has(s.i)) || set.has(add);
        if (!fit) missed[responses[i].barrier]++;
        if (fit && !base[i]) gained++;
        if (!fit && base[i]) lost++;
      });
      choices.push({
        id,
        add,
        remove: removed[0]?.i ?? null,
        covered: now + gained - lost,
        gained,
        lost,
        missed,
      });
    }
    if (r.ready) proposal('keep', null, []);
    for (const s of slots) {
      if (drop.length) proposal('move-' + s.i, s.i, drop);
      proposal('add-' + s.i, s.i, []);
    }
    return { plan, now, total: masks.length, counts, choices, ready: r.ready };
  }
  function draft(result, id) {
    const c = result.choices.find((x) => x.id === id);
    check(c, 'Choose an available proposal.');
    const plan = {
      ...result.plan,
      shows: result.plan.shows.map((s, i) => ({ ...s, oc: i === c.add || (s.oc && i !== c.remove) })),
    };
    check(
      week.inspect(plan).ready &&
        plan.shows.every((s, i) => !s.fixed || s.oc === result.plan.shows[i].oc),
      'Review this plan manually.',
    );
    return plan;
  }
  function simulation(sample) {
    const plan = { ...sample(3), rehearsal: true };
    const responses = [];
    for (const [day, arrival, leave, reasons] of [
      [0, 1140, 1320, [3]],
      [1, 1080, 1260, [1, 1, 2]],
      [3, 1080, 1320, [0, 0, 1, 2, 0]],
      [4, 720, 900, [2, 3]],
      [3, 1080, 1290, [0]],
    ]) {
      reasons.forEach((barrier) => responses.push({ day, arrival, leave, barrier }));
    }
    return { plan, responses };
  }
  return { barriers, validate, compare, draft, simulation, cleanPlan };
})(typeof module !== 'undefined' ? require('./engine.js') : Week);
if (typeof module !== 'undefined') module.exports = Audience;
