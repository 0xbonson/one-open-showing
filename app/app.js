'use strict';
const $ = (id) => document.getElementById(id);
const tag = (t, text, cls) => {
  const e = document.createElement(t);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};
const show = (id) => {
  $(id).showModal();
  $(id).scrollTop = 0;
};
document.querySelectorAll('.close').forEach((b) => (b.onclick = () => b.closest('dialog').close()));
const rehearsal = location.hash === '#seattle';
let original = sample(rehearsal ? 3 : 0),
  plan = original,
  previous = null,
  example = rehearsal ? 3 : 0,
  status;
const clock = (n) =>
  (Math.floor(n / 60) % 12 || 12) +
  (n % 60 ? ':' + String(n % 60).padStart(2, '0') : '') +
  (n % 1440 < 720 ? ' AM' : ' PM');
const span = (s) =>
  clock(s.time) +
  ' to ' +
  clock(s.time + plan.length) +
  (s.time + plan.length >= 1440 ? ' next day' : '');
const day = (p, i, opts = { weekday: 'long' }) =>
  Week.date(p, i).toLocaleDateString('en-US', { ...opts, timeZone: 'UTC' });
const date = (p, i) => day(p, i, { month: 'short', day: 'numeric' });
const range = (p) =>
  date(p, 0) +
  (Week.date(p).getUTCFullYear() === Week.date(p, 6).getUTCFullYear()
    ? ''
    : ', ' + Week.date(p).getUTCFullYear()) +
  ' to ' +
  date(p, 6) +
  ', ' +
  Week.date(p, 6).getUTCFullYear();
const label = (s) => day(plan, s.day) + ' at ' + clock(s.time) + ', room ' + s.room;
const state = (s) => (s.oc ? 'OC' : 'Off');
const detail = (s) =>
  s.fixed
    ? s.oc
      ? 'Promised'
      : 'Fixed off'
    : s.peak
      ? 'In window'
      : s.edge
        ? 'Check time'
        : 'Other time';
const lock = document.querySelector('.key svg');
function row(s, item) {
  const flag = item.querySelector('.switch') || tag('span', undefined, 'switch');
  flag
    .getAnimations()
    .filter((a) => a.id === 'handoff')
    .forEach((a) => a.cancel());
  const fixedChanged = item.disabled !== s.fixed;
  item.disabled = s.fixed;
  item.setAttribute('aria-pressed', String(s.oc));
  const clash = status.conflicts.find((c) => c.a.i === s.i || c.b.i === s.i);
  const note = clash ? 'Overlap' : detail(s);
  if (!flag.childElementCount || fixedChanged) {
    flag.replaceChildren(tag('span', state(s)));
    const thumb = tag('i');
    if (s.fixed) thumb.append(lock.cloneNode(true));
    flag.append(thumb);
  } else flag.firstChild.textContent = state(s);
  item.setAttribute(
    'aria-label',
    label(s) +
      ', ' +
      span(s) +
      ', ' +
      note +
      (s.fixed ? ', fixed' : '') +
      (s.oc ? ', open captions' : ', no open captions'),
  );
  const name = tag('b', day(plan, s.day), 'day');
  name.append(tag('small', date(plan, s.day)));
  const fields = [
    name,
    tag('span', span(s), 'time'),
    tag('span', 'Room ' + s.room, 'room'),
    tag('span', note, clash ? 'note conflict' : 'note'),
  ];
  if (!flag.parentElement) item.append(flag);
  while (item.firstChild !== flag) item.firstChild.remove();
  item.prepend(...fields);
  if (clash && status.conflicts.length === 1) {
    const rail = tag('span', undefined, 'rail');
    const scale = clash.b.end - clash.a.start;
    rail.style.setProperty('--from', (100 * (s.start - clash.a.start)) / scale + '%');
    rail.style.setProperty('--len', (100 * plan.length) / scale + '%');
    rail.style.setProperty('--cross', (100 * clash.minutes) / scale + '%');
    rail.setAttribute('aria-hidden', 'true');
    rail.append(tag('i'), tag('i'));
    item.querySelector('.time').append(rail);
  }
  item.onclick = () => {
    previous = plan;
    plan = { ...plan, shows: plan.shows.map((a, i) => (i === s.i ? { ...a, oc: !a.oc } : a)) };
    render(s.i);
  };
}
function summary(r) {
  const n = r.selected.length;
  if (r.edge) {
    const at = label(r.selected.find((s) => s.edge));
    return ['Review a boundary time.', at + '. Confirm the start before sharing listings.'];
  }
  if (r.pair) {
    const title = r.early ? 'Two shows count.' : 'One show qualifies.';
    const text =
      r.pair
        .slice()
        .sort((a, b) => a.start - b.start)
        .map((s) => day(plan, s.day) + ' at ' + clock(s.time) + ' in room ' + s.room)
        .join(' and ') + '.';
    return [title, text + (r.conflicts.length ? ' An overlapping pair still counts once.' : '')];
  }
  if (!n)
    return [
      'No shows marked OC.',
      r.early
        ? 'Choose two separate sessions including one in the weekend window.'
        : 'Choose one screening inside the time window.',
    ];
  if (r.early && n === 1)
    return [
      'One more show needed.',
      r.selected[0].peak
        ? 'Choose another session that does not overlap.'
        : 'Choose a separate show in the weekend window.',
    ];
  if (!r.selected.some((s) => s.peak))
    return [
      n === 2 ? 'Neither start qualifies.' : 'No start qualifies.',
      r.early
        ? 'Try Friday evening or the weekend. Other weekdays only count from week three.'
        : 'Choose an evening or weekend start. Weekday evenings now count.',
    ];
  const c = r.conflicts.find((c) => c.a.peak || c.b.peak);
  return [
    n === 2 ? 'Only one showing counts.' : 'No qualifying pair yet.',
    c
      ? day(plan, c.a.day) +
        ' at ' +
        clock(c.a.time) +
        ' and ' +
        (c.a.day === c.b.day ? '' : day(plan, c.b.day) + ' ') +
        clock(c.b.time) +
        ' overlap by ' +
        c.minutes +
        (c.minutes === 1 ? ' minute.' : ' minutes.') +
        (r.fix ? '' : ' Review the clash with staff.')
      : 'Choose two separate shows.',
  ];
}
const motion = matchMedia('(prefers-reduced-motion: no-preference)');
function render(focus) {
  status = Week.inspect(plan);
  const r = status;
  $('intro').textContent = r.early
    ? 'Choose two shows that don’t overlap. At least one must start on Friday evening or in the weekend window.'
    : 'Choose one show with open captions in the time window. Weekday evenings count from week three.';
  $('film').textContent = plan.title;
  $('duration').textContent = plan.length + ' min';
  const poster = $('poster');
  const art = example === null ? 'plain' : 'art' + example;
  if (art !== poster.className) {
    const old = poster.className;
    poster.querySelector('.outgoing')?.remove();
    poster.className = art;
    if (old && motion.matches) {
      const outgoing = tag('div', undefined, 'outgoing ' + old);
      poster.prepend(outgoing);
      outgoing.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: 340,
        easing: 'ease-out',
      }).onfinish = () => outgoing.remove();
      poster.querySelector('.movie').animate([{ opacity: 0, transform: 'translateY(6px)' }, {}], {
        duration: 300,
        easing: 'ease-out',
      });
    }
  }
  $('research').hidden = example !== 3;
  $('week').textContent = 'Release week ' + plan.week;
  $('dates').textContent = range(plan);
  const list = $('shows');
  if (list.children.length !== r.shows.length) {
    list.replaceChildren(...r.shows.map(() => tag('button', undefined, 'show')));
  }
  r.shows.forEach((s, i) => row(s, list.children[i]));
  $('examples').value = example ?? 'custom';
  $('undo').hidden = !previous;
  $('context').textContent = plan.rehearsal
    ? 'Seattle practice file. Listing copy is disabled.'
    : example === 3
      ? 'Timing exercise only. The theater’s caption choices are unknown.'
      : (example === null ? 'Local draft' : 'Fictional schedule') +
        ' for a qualifying Washington theater. Save your work from Staff sheet.';
  const [title, why] = summary(r);
  if (motion.matches && $('outcome').textContent && $('outcome').textContent !== title) {
    $('outcome').parentElement.animate([{ opacity: 0.35, transform: 'translateY(4px)' }, {}], {
      duration: 200,
      easing: 'ease-out',
    });
  }
  $('outcome').textContent = title;
  $('outcome').className = r.ready ? 'ok' : '';
  $('why').textContent = why + (!r.edge && !r.pair && !r.fix ? ' No fix with the available shows.' : '');
  $('resolve').textContent = r.ready
    ? example === 3 || plan.rehearsal
      ? 'Review rehearsal'
      : 'Review listings'
    : r.fix
      ? 'Preview a fix'
      : 'Review times';
  $('resolve').onclick = r.ready ? report : r.fix ? preview : () => $('edit').click();
  if (focus !== undefined)
    $('shows').children[r.shows.findIndex((s) => s.i === focus)].focus({ preventScroll: true });
  $('printable').replaceChildren(
    tag('h1', 'One Open Showing'),
    ...sheetContent(),
    tag('p', 'Reviewed by _______________________     Date __________________', 'reviewer'),
  );
}
$('rules').onclick = () => show('help');
$('examples').add(new Option('My schedule', 'custom'));
$('examples').lastChild.disabled = true;
$('examples').onchange = () => {
  if (
    (example === null || plan !== original) &&
    !confirm(
      'Replace this draft with a fictional example? Save a copy from Staff sheet first if needed.',
    )
  ) {
    $('examples').value = example ?? 'custom';
    return;
  }
  example = Number($('examples').value);
  previous = null;
  plan = original = sample(example);
  render();
};
$('reset').onclick = () => {
  if (plan !== original) {
    previous = plan;
    plan = original;
    render();
  }
};
$('undo').onclick = () => {
  if (previous) {
    plan = previous;
    previous = null;
    render();
    $('reset').focus();
  }
};
function compareGuest(options, chosen) {
  const on = !$('request').hidden && $('compareGuest').checked;
  $('availability').hidden = !on;
  $('feedback').hidden = !on;
  const arrival = Number($('arrival').value);
  const leave = Number($('leave').value);
  const offset = Number($('guestDay').value);
  const valid = leave > arrival;
  const matches = on && valid ? Week.guestTimes(options, plan.length, offset, arrival, leave) : [];
  const fits = matches.includes(chosen);
  const list = $('choices');
  list.querySelectorAll('button,option').forEach((el, i) => {
    const match = matches.includes(options[i]);
    const description = label(options[i]) + (match ? ', fits the guest' : '');
    if (el.tagName === 'OPTION') el.textContent = description;
    else {
      el.classList.toggle('available', match);
      if (match) el.setAttribute('aria-description', 'Fits the guest');
      else el.removeAttribute('aria-description');
    }
  });
  $('accept').textContent = on && !fits ? 'Apply for timing only' : 'Apply to draft';
  $('accept').disabled = on && !valid;
  if (!on) return;
  const start = (chosen.day - offset) * 1440 + chosen.time;
  const end = start + plan.length;
  const spare = leave - end;
  const minutes = (n) => Math.abs(n) + (Math.abs(n) === 1 ? ' minute' : ' minutes');
  $('count').textContent = !valid
    ? 'Check the hours.'
    : !matches.length
      ? 'No new show fits.'
      : matches.length === 1
        ? 'One new show fits.'
        : matches.length + ' new shows fit.';
  const reason = !valid
    ? 'Choose a departure after arrival.'
    : chosen.day !== offset && !(chosen.day === offset + 1 && leave > 1440)
      ? 'The ' + day(plan, chosen.day) + ' show is on the wrong day.'
      : start < arrival
        ? 'This show starts ' + minutes(arrival - start) + ' before arrival.'
        : 'Ends at ' +
          clock(end) +
          (end >= 1440 ? ' next day' : '') +
          (spare === 0
            ? ', exactly on time.'
            : ', ' + minutes(spare) + (fits ? ' to spare.' : ' too late.'));
  $('match').textContent = reason;
  $('match').className = fits ? 'fits' : '';
}
function guestControls(options, refresh) {
  $('request').hidden = !options.length;
  $('compareGuest').checked = example === 3;
  if (!options.length) return;
  $('guestDay').replaceChildren(...Array.from({ length: 7 }, (_, i) => new Option(day(plan, i), i)));
  const saturday = Array.from({ length: 7 }, (_, i) => i).find(
    (i) => Week.date(plan, i).getUTCDay() === 6,
  );
  $('guestDay').value = String(example === 3 ? saturday : options[0].day);
  const times = (start, end) =>
    Array.from({ length: (end - start) / 15 + 1 }, (_, i) => {
      const time = start + i * 15;
      return new Option(clock(time) + (time >= 1440 ? ' next day' : ''), time);
    });
  $('arrival').replaceChildren(...times(0, 1425));
  $('leave').replaceChildren(...times(15, 1920));
  $('arrival').value = example === 3 ? '1080' : String(Math.floor(options[0].time / 15) * 15);
  $('leave').value =
    example === 3 ? '1320' : String(Math.ceil((options[0].time + plan.length) / 15) * 15);
  $('request').onchange = refresh;
}
function preview() {
  const options = status.alternatives;
  const group = $('which');
  group.hidden = options.length < 2;
  $('choices').replaceChildren();
  $('previewTitle').textContent = example === 3 ? 'Seattle rehearsal' : 'Try this change';
  $('whichLabel').textContent = options.length + ' new times meet the timing rule';
  let chosen = status.fix.add[0];
  const refresh = () => compareGuest(options, chosen);
  guestControls(options, refresh);
  const choose = (s) => {
    chosen = s;
    drawChange({ ...status.fix, add: [s] });
    refresh();
  };
  if (!group.hidden) {
    const list = $('choices');
    if (options.length <= 10) {
      const oneRoom = options.every((s) => s.room === options[0].room);
      let dayRow;
      for (const s of options) {
        if (!dayRow || dayRow.dataset.offset !== String(s.day)) {
          dayRow = tag('div', undefined, 'dayRow');
          dayRow.dataset.offset = String(s.day);
          dayRow.append(tag('b', day(plan, s.day)));
          list.append(dayRow);
        }
        const b = tag('button', clock(s.time) + (oneRoom ? '' : ' Room ' + s.room));
        b.setAttribute('aria-label', label(s));
        b.type = 'button';
        b.setAttribute('aria-pressed', String(s === status.fix.add[0]));
        b.onclick = () => {
          for (const el of list.querySelectorAll('button'))
            el.setAttribute('aria-pressed', String(el === b));
          choose(s);
        };
        dayRow.append(b);
      }
    } else {
      const select = tag('select');
      select.setAttribute('aria-label', 'New OC time');
      options.forEach((s, i) => select.add(new Option(label(s), i, false, s === status.fix.add[0])));
      select.onchange = () => choose(options[select.selectedIndex]);
      list.append(select);
    }
    choose(status.fix.add[0]);
  } else {
    drawChange(status.fix);
    refresh();
  }
  show('preview');
}
function drawChange(f) {
  $('changes').replaceChildren();
  for (const [verb, rows] of [
    ['Remove draft OC', f.drop],
    ['Add OC', f.add],
    ['Keep promised OC', status.selected.filter((s) => s.fixed)],
  ]) {
    rows.forEach((s) => {
      const p = tag('p', undefined, 'change');
      p.append(tag('b', verb), tag('span', label(s)));
      $('changes').append(p);
    });
  }
  const next = Week.inspect(Week.apply(plan, f));
  const c = status.conflicts.find((c) => c.a.peak || c.b.peak) || status.conflicts[0];
  if (c) {
    const visual = tag('figure');
    const spanMinutes = c.b.end - c.a.start;
    for (const s of [c.a, c.b]) {
      const t = tag('div', label(s), 'barLabel'),
        line = tag('div', undefined, 'bar'),
        block = tag('span');
      block.style.width = (100 * plan.length) / spanMinutes + '%';
      block.style.marginLeft = (100 * (s.start - c.a.start)) / spanMinutes + '%';
      const cross = tag('i');
      cross.style.width = (100 * c.minutes) / plan.length + '%';
      if (s === c.a) cross.style.marginLeft = 'auto';
      block.append(cross);
      line.append(block);
      visual.append(t, line);
    }
    visual.append(
      tag(
        'figcaption',
        c.minutes +
          (c.minutes === 1 ? ' minute' : ' minutes') +
          ' in common from ' +
          clock(c.b.start) +
          ' to ' +
          clock(c.a.end) +
          '.',
      ),
    );
    $('changes').prepend(visual);
  }

  $('reason').textContent =
    (f.extra
      ? 'Needs ' + f.extra + ' additional OC ' + (f.extra === 1 ? 'show. ' : 'shows. ')
      : 'Same number of OC shows. ') +
    (next.conflicts.length ? 'An overlap remains. ' : '') +
    (example === 3
      ? 'Public Seattle start times. Release week, room and caption choices are simulated.'
      : 'Showtimes stay the same. Verify the caption file and staff coverage.');
  $('accept').onclick = () => {
    // Move the OC switch only when there is a single unambiguous handoff.
    const flagFor = (s) =>
      $('shows').children[status.shows.findIndex((row) => row.i === s.i)].querySelector('.switch');
    const from =
      motion.matches && f.drop.length === 1 && f.add.length === 1
        ? flagFor(f.drop[0]).getBoundingClientRect()
        : null;
    previous = plan;
    plan = Week.apply(plan, f);
    $('preview').close();
    render();
    $('resolve').focus({ preventScroll: true });
    if (from) {
      const flag = flagFor(f.add[0]);
      const to = flag.getBoundingClientRect();
      if (from.top >= 0 && to.top >= 0 && Math.max(from.bottom, to.bottom) <= innerHeight) {
        // The whole switch is travelling. Avoid a second thumb motion inside it.
        for (const affected of [flag, flagFor(f.drop[0])]) {
          affected.getAnimations({ subtree: true }).forEach((a) => a.finish());
        }
        flag.animate(
          [
            { transform: 'translateY(' + (from.top - to.top) + 'px)', zIndex: 2 },
            { transform: 'none', zIndex: 2 },
          ],
          { id: 'handoff', duration: 340, easing: 'cubic-bezier(.2,.75,.25,1)' },
        );
      }
    }
  };
}
function listings() {
  return [
    plan.title + ' • Open captions',
    ...status.selected.map(
      (s) =>
        day(plan, s.day, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }) +
        ' at ' +
        clock(s.time) +
        ' • Room ' +
        s.room +
        ' • OC',
    ),
  ].join('\n');
}
function sheetContent() {
  const [title, text] = summary(status);
  const out = [
    tag('h3', plan.title + ' • Week ' + plan.week),
    tag(
      'p',
      range(plan) + ' • ' + plan.length + ' min' + (example === null ? '' : ' • Fictional example'),
    ),
    tag('h3', title),
    tag('p', text),
  ];
  if (plan.rehearsal)
    out.push(tag('p', 'Edited Seattle practice file. Do not use as a theater listing.'));
  if (example === 3)
    out.push(
      tag(
        'p',
        'Seattle exercise. Public showtimes, simulated release date, rooms and OC labels. Do not use as a theater listing.',
      ),
    );
  if (status.edge) out.push(tag('p', 'Verify any OC time exactly on a statutory boundary.'));
  out.push(tag('h3', 'Schedule review'));
  for (const s of status.shows) {
    const old = original.shows[s.i];
    const change = old.oc !== s.oc ? (s.oc ? 'Added OC' : 'Removed draft OC') : state(s);
    out.push(
      tag(
        'p',
        date(plan, s.day) +
          ' • ' +
          span(s) +
          ' • Room ' +
          s.room +
          ' • ' +
          change +
          (s.fixed ? ' (fixed)' : '') +
          (s.oc && s.edge ? ' (check boundary)' : ''),
        'entry',
      ),
    );
  }
  for (const c of status.conflicts.slice(0, 10))
    out.push(
      tag(
        'p',
        label(c.a) + ' overlaps ' + label(c.b) + ' by ' + c.minutes + ' min. Verify any exception.',
      ),
    );
  if (status.conflicts.length > 10)
    out.push(
      tag('p', 'Showing 10 of ' + status.conflicts.length + ' overlaps. Review the full schedule.'),
    );
  if (status.ready)
    out.push(
      tag('h3', example === 3 || plan.rehearsal ? 'Rehearsal only' : 'Draft listings'),
      tag('pre', listings()),
    );
  else out.push(tag('p', 'Hold the listings for staff review.'));
  out.push(
    tag(
      'p',
      'Timing check only. Verify the release week, other weeks, eligibility, hardware, caption files, website contact, OC advertising and any exceptions. Keep supporting records for at least one year. See RCW 49.60.540.',
      'fine',
    ),
  );
  return out;
}
function report() {
  $('report').replaceChildren(...sheetContent());
  $('saved').textContent = '';
  $('listing').hidden = !status.ready || example === 3 || !!plan.rehearsal;
  show('sheet');
}
$('print').onclick = report;
$('paper').onclick = () => window.print();
$('save').onclick = () => {
  const a = tag('a');
  a.download = 'screenings-week-' + plan.week + '.json';
  const savedPlan = example === 3 ? { ...plan, rehearsal: true } : plan;
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(savedPlan, null, 2)], { type: 'application/json' }),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  $('saved').textContent =
    'Open this file later from Edit schedule. The current selections become the new starting point.';
};
$('listing').onclick = async () => {
  try {
    await navigator.clipboard.writeText(listings());
    $('saved').textContent = 'Draft listings copied.';
  } catch {
    $('saved').textContent = 'Select the draft listings above to copy them manually.';
  }
};
const months =
  'January February March April May June July August September October November December'.split(' ');
function parseRelease(value) {
  const raw = value.trim();
  const parts = /^([a-z]+)\s+(\d{1,2}),?\s+(20\d{2})$/i.exec(raw);
  if (!parts) return raw;
  const month =
    months.findIndex((name) =>
      [name.toLowerCase(), name.slice(0, 3).toLowerCase()].includes(parts[1].toLowerCase()),
    ) + 1;
  return [parts[3], String(month).padStart(2, '0'), parts[2].padStart(2, '0')].join('-');
}
function readClock(value) {
  const parts = /^(1[0-2]|0?[1-9])(?::([0-5]\d))?\s*([ap])m$/i.exec(value.trim());
  if (!parts) return NaN;
  return ((+parts[1] % 12) + (parts[3].toLowerCase() === 'p' ? 12 : 0)) * 60 + Number(parts[2] || 0);
}
const values = () => ({
  title: $('name').value.trim(),
  release: parseRelease($('release').value),
  week: Number($('number').value),
  length: Number($('length').value),
});
function weekdays() {
  const p = values();
  try {
    Week.inspect({ ...p, title: 'Film', length: 1, shows: baseShow() });
    $('range').textContent = range(p);
  } catch {
    $('range').textContent = 'Enter a valid release date and week.';
    return;
  }
  for (const select of $('rows').querySelectorAll('.weekday'))
    Array.from(select.options).forEach(
      (o, i) => (o.text = day(p, i, { weekday: 'short' }) + ' ' + date(p, i)),
    );
}
function baseShow() {
  return [{ day: 0, room: 1, time: 1080, oc: false, fixed: false }];
}
function editRow(s) {
  const row = tag('div', undefined, 'editrow');
  const field = (caption, type, v) => {
    const label = tag('label', caption);
    const input = tag(type === 'select' ? 'select' : 'input');
    if (type !== 'select') {
      input.type = type;
      input.required = true;
      input.value = v;
    }
    label.append(input);
    row.append(label);
    return input;
  };
  const daySelect = field('Day', 'select');
  daySelect.className = 'weekday';
  for (let i = 0; i < 7; i++) daySelect.add(new Option('Day ' + (i + 1), i));
  daySelect.value = s.day;
  const time = field('Start', 'text', clock(s.time));
  time.maxLength = 12;
  time.autocomplete = 'off';
  time.placeholder = '7 PM';
  const room = field('Room', 'number', s.room);
  room.min = 1;
  room.max = 999;
  const pick = field('Status', 'select');
  ['Available', 'Draft OC', 'Fixed off', 'Promised OC'].forEach((v, i) => pick.add(new Option(v, i)));
  pick.value = Number(s.fixed) * 2 + Number(s.oc);
  const remove = tag('button', 'Remove');
  remove.type = 'button';
  remove.onclick = () => {
    row.remove();
    $('add').disabled = false;
  };
  row.append(remove);
  $('rows').append(row);
}
function fill(p) {
  $('training').hidden = !(p.rehearsal || (p === plan && example === 3));
  for (const [id, v] of Object.entries({
    name: p.title,
    release: new Date(p.release + 'T00:00:00Z').toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC',
    }),
    number: p.week,
    length: p.length,
  }))
    $(id).value = v;
  $('error').textContent = '';
  $('rows').replaceChildren();
  p.shows.forEach(editRow);
  weekdays();
  $('add').disabled = p.shows.length >= 100;
}
$('number').oninput = $('release').oninput = weekdays;
$('edit').onclick = () => {
  fill(plan);
  show('editor');
};
$('add').onclick = () => {
  editRow(baseShow()[0]);
  weekdays();
  $('add').disabled = $('rows').children.length >= 100;
  $('rows').lastChild.querySelector('select').focus();
};
function warn(message) {
  $('error').textContent = message;
  $('error').scrollIntoView({ block: 'nearest' });
}
$('load').onclick = () => $('file').click();
$('file').onchange = async () => {
  const file = $('file').files[0];
  if (!file) return;
  $('file').value = '';
  try {
    if (file.size > 75000) throw Error();
    const p = JSON.parse(await file.text());
    Week.inspect(p);
    fill(p);
    $('editor').scrollTop = 0;
  } catch {
    warn('Use a saved schedule JSON file up to 75 KB with valid dates, shows and rooms.');
  }
};
$('form').onsubmit = (e) => {
  e.preventDefault();
  const shows = Array.from($('rows').children, (row) => {
    const [d, t, r, s] = row.querySelectorAll('select,input');
    const start = readClock(t.value);
    return {
      day: +d.value,
      time: start,
      room: +r.value,
      oc: !!(+s.value % 2),
      fixed: +s.value > 1,
    };
  });
  const invalidTime = shows.findIndex((s) => !Number.isFinite(s.time));
  if (invalidTime >= 0) {
    const input = $('rows').children[invalidTime].querySelector('input');
    input.setCustomValidity('Enter a time such as 7 PM or 7:15 PM.');
    input.oninput = () => input.setCustomValidity('');
    input.reportValidity();
    return;
  }
  const next = { ...values(), shows };
  if (!$('training').hidden) next.rehearsal = true;
  try {
    Week.inspect(next);
  } catch (err) {
    warn(err.message);
    return;
  }
  original = plan = next;
  previous = null;
  example = null;
  $('editor').close();
  render();
};
render();
$('loading').remove();
$('seattle').hidden = false;
if (rehearsal) preview();
