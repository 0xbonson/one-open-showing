'use strict';
const $ = (id) => document.getElementById(id);
const make = (tag, text, cls = '') => {
  const el = document.createElement(tag);
  el.className = cls;
  el.textContent = text;
  return el;
};
const put = (id, t) => ($(id).textContent = t);
const clock = (m) =>
  (Math.floor(m / 60) % 12 || 12) +
  (m % 60 ? ':' + String(m % 60).padStart(2, '0') : '') +
  (m % 1440 < 720 ? ' AM' : ' PM') +
  (m >= 1440 ? ' next day' : '');
let demo = Audience.simulation(sample),
  data,
  plan,
  chosen,
  decision = null,
  simulated = true;
const hosted = ['http:', 'https:'].includes(location.protocol);
const token = hosted && /^#[gs]_[a-f0-9]{64}$/.test(location.hash) ? location.hash.slice(1) : '';
const online = !!token;
const guestOnly = token.startsWith('g_');
if (hosted) window.addEventListener('hashchange', () => location.reload());
const day = (i) =>
  Week.date(plan, i).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
const name = (i) => {
  if (i === null) return 'Current schedule';
  const s = plan.shows[i];
  return day(s.day) + ' at ' + clock(s.time) + ' · Room ' + s.room;
};
const usd = (n) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
const views = ['desk', 'guest', 'pilot', 'notice'];
function show(view) {
  if (online && (guestOnly ? ['pilot', 'desk'].includes(view) : view === 'guest')) return;
  for (const id of views) $(id).hidden = id !== view;
  for (const b of document.querySelectorAll('[data-view]')) {
    b.hidden =
      online && (guestOnly ? ['pilot', 'desk'].includes(b.dataset.view) : b.dataset.view === 'guest');
    if (b.dataset.view === view) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  }
  if (view === 'notice') notice();
  if (view === 'guest') personal();
}
function warn(e) {
  put('error', e.message);
  if (e.message) $('error').scrollIntoView({ block: 'nearest' });
}
async function api(path, body) {
  if (!navigator.onLine) throw Error('Reconnect to use a private round. No response has been queued.');
  const r = await fetch('/v1/' + path, {
    cache: 'no-store',
    method: body ? 'POST' : 'GET',
    headers: {
      Authorization: 'Bearer ' + token,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const v = await r.json().catch(() => {
    throw Error('Private rounds require the pilot server. Open the demo without a private link.');
  });
  if (!r.ok) throw Error(v.error || 'Could not open this week.');
  return v;
}
function setUp() {
  put(
    'venue',
    plan.title +
      ' · ' +
      plan.length +
      ' min · ' +
      day(0) +
      (Week.date(plan, 0).getUTCFullYear() === Week.date(plan, 6).getUTCFullYear()
        ? ''
        : ', ' + Week.date(plan, 0).getUTCFullYear()) +
      ' to ' +
      day(6) +
      ' ' +
      Week.date(plan, 6).getUTCFullYear(),
  );
  put(
    'mode',
    online
      ? (guestOnly ? 'Guest access' : 'Staff access') + (plan.rehearsal ? ' · Practice week' : '')
      : simulated
        ? 'Seattle · Simulated responses'
        : 'Local exercise · This session only',
  );
  if (online) put('foot', 'Private pilot. No ticket sales or public listings.');
  $('planner').hidden = online;
  for (const id of ['reset', 'load']) $(id).hidden = online;
  $('refresh').hidden = $('check').hidden = !online;
  if (!guestOnly) {
    const entries = data.choices.filter((c) => c.remove === null);
    $('time').replaceChildren(...entries.map((c) => new Option(name(c.add), c.add ?? 'keep')));
    const best = entries.reduce((a, b) => (b.covered > a.covered ? b : a));
    const bestMove = data.choices.find((c) => c.remove !== null && c.add === best.add);
    const pre = data.choices.find((c) => c.id === decision?.id);
    for (const control of ['time', 'add', 'move']) $(control).disabled = online && !!decision;
    if (online && decision) put('mode', 'Staff access · Round closed');
    chosen = pre || bestMove || best;
    $('time').value = String(chosen.add ?? 'keep');
    put(
      'premise',
      data.now +
        ' of ' +
        data.total +
        ' responses fit the current draft. ' +
        (bestMove
          ? 'Moving a draft caption saves a slot. Adding one keeps the old time available.'
          : 'Check whether an extra captioned screening would help.'),
    );
    $('move').hidden = !bestMove;
    $('actions').hidden = !bestMove;
    put('add', 'Keep both times');
    put(
      'method',
      data.total +
        ' responses. ' +
        (simulated && !online ? 'The first twelve are fictional.' : '') +
        ' No names requested.',
    );
    $('barriers').replaceChildren(
      ...data.counts.map((n, i) => {
        const row = make('div', '');
        const bar = document.createElement('meter');
        bar.max = Math.max(1, data.total);
        bar.value = n;
        bar.setAttribute('aria-label', Audience.barriers[i]);
        row.append(make('span', Audience.barriers[i]), make('b', ''), bar);
        return row;
      }),
    );
    $('comparison').replaceChildren(
      ...entries.map((c) => {
        const row = make('tr', '');
        const move = data.choices.find((x) => x.add === c.add && x.remove !== null);
        row.dataset.slot = c.add ?? 'keep';
        row.append(
          make('td', name(c.add)),
          make('td', move ? move.covered : 'Not used'),
          make('td', c.add === null ? 'Current' : c.covered),
        );
        return row;
      }),
    );
    display();
  }
  $('day').replaceChildren(...Array.from({ length: 7 }, (_, i) => new Option(day(i), i)));
  $('day').value = String((6 - Week.date(plan).getUTCDay() + 7) % 7);
  $('arrival').value = '1080';
  $('leave').value = '1320';
  $('barrier').value = '3';
  $('form').hidden = !!decision;
  $('again').hidden = true;
  put('receipt', decision ? 'This round is closed. See the community notice.' : '');
  put(
    'privacy',
    online
      ? 'This saves your time window and barrier with the pilot operator. No name or contact details. One response per window, please.'
      : 'Stays in this tab until you reload. No names, accounts or personal messages.',
  );
  put('title', $('venue').textContent);
}
function display() {
  const c = chosen;
  $('barriers')
    .querySelectorAll('b')
    .forEach((label, i) => {
      label.textContent =
        data.counts[i] +
        (data.counts[i] === 1 ? ' reply · ' : ' replies · ') +
        c.missed[i] +
        ' still out';
      const meter = label.nextElementSibling;
      meter.max = Math.max(1, data.counts[i]);
      meter.value = c.missed[i];
      meter.setAttribute('aria-label', Audience.barriers[i] + ', responses still outside this plan');
    });
  const kept = data.now - c.lost,
    outside = data.total - data.now - c.gained;
  const groups = [
    ['kept', kept, 'Kept', '•'],
    ['won', c.gained, 'Gained', '+'],
    ['lost', c.lost, 'Lost', '×'],
    ['outside', outside, 'Still out', ''],
  ];
  $('legend').replaceChildren(...groups.map(([cls, n, t]) => make('span', n + ' ' + t, cls)));
  const seats = $('seats');
  seats.replaceChildren();
  for (const [cls, n, , mark] of groups) {
    const count = data.total <= 48 ? n : Math.round((n / data.total) * 36);
    for (let i = 0; i < count; i++) seats.append(make('i', mark, 'seat ' + cls));
  }
  put(
    'unit',
    !data.total
      ? 'No responses yet.'
      : data.total > 48
        ? 'Approximate shares. The counts below the seats are exact.'
        : 'Each seat is a response. No tickets have been booked.',
  );
  put(
    'score',
    !data.total
      ? 'Waiting for responses.'
      : c.covered +
          ' of ' +
          data.total +
          ' fit' +
          (c.lost ? ', ' + c.lost + (c.lost === 1 ? ' loses' : ' lose') + ' access.' : '.'),
  );
  put(
    'detail',
    c.add === null
      ? 'Keep the current schedule.'
      : c.remove !== null
        ? 'Move captions from ' +
          name(c.remove) +
          '. ' +
          c.gained +
          (c.gained === 1 ? ' response gains a time.' : ' responses gain a time.')
        : 'Keep every existing caption and add one at ' + name(c.add) + '.',
  );
  const valid = $('budget').checkValidity();
  put(
    'cost',
    c.remove !== null || c.add === null
      ? 'No extra captioned show. All start times stay fixed.'
      : valid
        ? 'One extra captioned show. Estimated venue cost ' +
          usd(Math.max(0, +$('labor').value - Number($('credit').value))) +
          ' after partner support.'
        : 'Enter valid costs in Pilot costs.',
  );
  $('move').setAttribute('aria-pressed', String(c.remove !== null));
  $('add').setAttribute('aria-pressed', String(c.remove === null));
  for (const row of $('comparison').rows)
    row.classList.toggle('selected', row.dataset.slot === $('time').value);
  $('record').disabled = online && !!decision;
  put(
    'record',
    decision?.id === c.id
      ? 'View decision'
      : online
        ? 'Close round and choose'
        : 'Preview community notice',
  );
  if (decision?.id === c.id) $('record').disabled = false;
}
function select(move) {
  const id = $('time').value;
  if (online && decision) return;
  chosen = data.choices.find((c) => c.id === (id === 'keep' ? 'keep' : (move ? 'move-' : 'add-') + id));
  if (!online && decision?.id !== chosen.id) decision = null;
  display();
}
function windowInput() {
  return {
    day: +$('day').value,
    arrival: +$('arrival').value,
    leave: +$('leave').value,
    barrier: +$('barrier').value,
  };
}
function personal() {
  try {
    const v = Audience.validate(windowInput());
    const options = Week.guestTimes(plan.shows, plan.length, v.day, v.arrival, v.leave);
    put(
      'personal',
      options.length
        ? 'Film times that fit before caption decisions are made · ' +
            options
              .map((s) => {
                const start = (s.day - v.day) * 1440 + s.time;
                return clock(start) + ' to ' + clock(start + plan.length);
              })
              .join(', ')
        : 'No full screening fits this window. You can still count it as an unmet request.',
    );
    $('submit').disabled = false;
  } catch (e) {
    put('personal', e.message);
    $('submit').disabled = true;
  }
}
function notice() {
  put(
    'outcome',
    decision
      ? 'Captioned times for staff review. ' +
          (plan.rehearsal ? 'Seattle practice only.' : 'Draft only.')
      : 'No decision yet. Visit again after staff review.',
  );
  $('times').replaceChildren(
    ...(decision?.times || []).map((s) =>
      make(
        'p',
        day(s.day) +
          ' · ' +
          clock(s.time) +
          ' to ' +
          clock(s.time + plan.length) +
          ' · Room ' +
          s.room +
          ' · Open captions',
      ),
    ),
  );
  $('print').disabled = !decision;
}
function budget() {
  const b = $('budget');
  if (!b.checkValidity()) {
    put('economics', 'Enter valid costs and a positive ticket margin.');
    if (data) display();
    return;
  }
  const amount = (id) => Math.round(100 * Number($(id).value));
  const monthly =
    amount('fee') + Math.max(0, amount('labor') - amount('credit')) * Number($('volume').value);
  put(
    'economics',
    'Venue spends ' +
      usd(monthly / 100) +
      ' monthly. It takes ' +
      Math.ceil(monthly / amount('ticket')) +
      ' extra tickets to cover that. Service contribution is ' +
      usd((amount('fee') - amount('service')) / 100) +
      ' per venue before fixed costs.',
  );
  if (data) display();
}
function save(name, text, type) {
  const a = document.createElement('a');
  a.download = name;
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
async function start() {
  if (online) {
    const result = await api('week');
    plan = result.plan;
    decision = result.decision;
    data = guestOnly ? null : result;
  } else {
    data = Audience.compare(demo.plan, demo.responses);
    plan = data.plan;
  }
  setUp();
  show(guestOnly ? (decision ? 'notice' : 'guest') : 'desk');
  document.querySelector('nav').hidden = false;
}
for (const id of ['arrival', 'leave']) {
  for (let t = id === 'arrival' ? 0 : 15; t <= (id === 'arrival' ? 1425 : 1920); t += 15)
    $(id).add(new Option(clock(t), t));
}
Audience.barriers.forEach((v, i) => $('barrier').add(new Option(v, i)));
for (const b of document.querySelectorAll('[data-view]'))
  b.onclick = () => {
    if (plan) {
      warn({ message: '' });
      show(b.dataset.view);
    }
  };
$('move').onclick = () => select(true);
$('add').onclick = () => select(false);
$('time').onchange = () => select(chosen.remove !== null);
$('budget').oninput = budget;
$('budget').onsubmit = (e) => e.preventDefault();
$('form').onchange = personal;
$('form').onsubmit = async (e) => {
  e.preventDefault();
  $('submit').disabled = true;
  try {
    const v = Audience.validate(windowInput());
    warn({ message: '' });
    if (online) await api('responses', v);
    else {
      const next = [...demo.responses, v];
      data = Audience.compare(plan, next);
      demo.responses = next;
      decision = null;
      setUp();
    }
    $('form').hidden = true;
    $('again').hidden = false;
    put(
      'receipt',
      online
        ? 'Response counted. Check Notice for the outcome.'
        : 'Response counted in this tab. Open Compare to see the effect.',
    );
  } catch (err) {
    warn(err);
    $('submit').disabled = false;
  }
};
$('again').onclick = () => {
  $('form').hidden = false;
  $('again').hidden = true;
  put('receipt', '');
  $('day').value = String((6 - Week.date(plan).getUTCDay() + 7) % 7);
  $('arrival').value = '1080';
  $('leave').value = '1320';
  $('barrier').value = '3';
  personal();
  $('day').focus();
};
$('record').onclick = async () => {
  try {
    if (online && !decision) {
      if (!confirm('Close this private round? Guests with its link will see the draft times.')) return;
      const proposal = chosen;
      decision = await api('decision', { id: proposal.id, total: data.total });
      setUp();
    } else if (!online) {
      decision = { id: chosen.id, times: Week.inspect(Audience.draft(data, chosen.id)).selected };
    }
    display();
    show('notice');
    window.scrollTo(0, 0);
  } catch (e) {
    warn(e);
  }
};
$('download').onclick = () =>
  save('review-week.json', JSON.stringify(Audience.draft(data, chosen.id), null, 2), 'application/json');
$('csv').onclick = () =>
  save(
    'audience-totals.csv',
    [
      'proposal,added_index,removed_index,responses,before,after,gained,lost,unmet_ride,unmet_work,unmet_care,unmet_other',
      ...data.choices.map((c) =>
        [c.id, c.add, c.remove, data.total, data.now, c.covered, c.gained, c.lost, ...c.missed].join(
          ',',
        ),
      ),
    ].join('\r\n'),
    'text/csv',
  );
$('load').onclick = () => $('file').click();
$('file').onchange = async () => {
  const file = $('file').files[0];
  $('file').value = '';
  if (!file) return;
  try {
    if (file.size > 75000) throw Error('Choose a planner file up to 75 KB.');
    const input = JSON.parse(await file.text());
    const checked = Audience.compare(input, []);
    if (!confirm('Start a new comparison without carrying over responses from this tab?')) return;
    demo = { plan: checked.plan, responses: [] };
    decision = null;
    simulated = false;
    warn({ message: '' });
    await start();
  } catch (e) {
    warn(e instanceof SyntaxError ? Error('Use a saved planner JSON file.') : e);
  }
};
$('reset').onclick = () => {
  if (confirm('Replace this comparison and its responses with the Seattle demo?')) {
    demo = Audience.simulation(sample);
    simulated = true;
    decision = null;
    warn({ message: '' });
    start().catch(warn);
  }
};
$('paper').onclick = () => {
  document.body.classList.add('form');
  window.print();
};
window.onafterprint = () => document.body.classList.remove('form');
$('print').onclick = () => {
  document.body.classList.remove('form');
  window.print();
};
$('refresh').onclick = $('check').onclick = async (e) => {
  warn({ message: '' });
  try {
    await start();
    if (e.target.id === 'check') show('notice');
  } catch (err) {
    warn(err);
  }
};
budget();
start().catch((e) => {
  document.querySelector('nav').hidden = true;
  warn(e);
});
if (hosted && 'serviceWorker' in navigator)
  navigator.serviceWorker
    .register('offline.js')
    .catch(() =>
      put('foot', 'Offline installation unavailable. This page still works while connected.'),
    );
