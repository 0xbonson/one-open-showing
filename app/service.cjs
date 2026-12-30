'use strict';
const { DatabaseSync } = require('node:sqlite');
const { randomBytes, createHash } = require('node:crypto');
const { createServer } = require('node:http');
const fs = require('node:fs'),
  path = require('node:path');
const Audience = require('./audience.js'),
  Week = require('./engine.js');
const hash = (value) => createHash('sha256').update(value).digest('hex');
const newKey = (role) => role + '_' + randomBytes(32).toString('hex');
const allowed = new Set([
  'index.html',
  'style.css',
  'app.js',
  'community.html',
  'community.css',
  'community.js',
  'engine.js',
  'samples.js',
  'audience.js',
  'offline.js',
  'cinema.webmanifest',
]);
const types = {
  html: 'text/html',
  css: 'text/css',
  js: 'text/javascript',
  svg: 'image/svg+xml',
  png: 'image/png',
  webmanifest: 'application/manifest+json',
  ttf: 'font/ttf',
  txt: 'text/plain',
};
function force(test, status, message) {
  if (!test) throw Object.assign(new Error(message), { status });
}
function open(file) {
  const db = new DatabaseSync(file);
  db.exec(
    'PRAGMA busy_timeout=4000; CREATE TABLE IF NOT EXISTS rounds(staff TEXT PRIMARY KEY,guest TEXT UNIQUE NOT NULL,plan TEXT NOT NULL,responses TEXT NOT NULL,choice TEXT)',
  );
  function create(input) {
    const { plan } = Audience.compare(input, []);
    const staff = newKey('s'),
      guest = newKey('g');
    db.prepare("INSERT INTO rounds VALUES (?,?,?,'[]',NULL)").run(
      hash(staff),
      hash(guest),
      JSON.stringify(plan),
    );
    return { staff, guest };
  }
  function request(key, method, route, body) {
    const row = db.prepare('SELECT * FROM rounds WHERE staff=? OR guest=?').get(hash(key), hash(key));
    force(row, 401, 'Use a valid private pilot link.');
    const staff = row.staff === hash(key);
    const plan = JSON.parse(row.plan);
    const responses = JSON.parse(row.responses);
    const times = (id) =>
      Week.inspect(Audience.draft(Audience.compare(plan, responses), id)).selected.map(
        ({ day, time, room }) => ({ day, time, room }),
      );
    if (method === 'GET' && route === 'week') {
      const decision = row.choice
        ? { times: times(row.choice), ...(staff ? { id: row.choice } : {}) }
        : null;
      if (staff) return { ...Audience.compare(plan, responses), decision };
      return {
        plan: { ...plan, shows: plan.shows.map(({ day, time, room }) => ({ day, time, room })) },
        decision,
      };
    }
    if (method === 'DELETE' && route === 'week') {
      force(staff, 403, 'Staff access required.');
      db.prepare('DELETE FROM rounds WHERE staff=?').run(row.staff);
      return { deleted: true };
    }
    force(method === 'POST' && ['decision', 'responses'].includes(route), 404, 'Unknown action.');
    force(staff === (route === 'decision'), 403, 'Use the correct role for this action.');
    force(!row.choice, 409, 'Round closed. Check Notice for the decision.');
    if (route === 'responses') {
      force(responses.length < 500, 409, 'Round full.');
      try {
        Audience.validate(body);
      } catch {
        force(false, 400, 'Use only a day, arrival, departure and barrier code.');
      }
      responses.push(body);
      const updated = db
        .prepare('UPDATE rounds SET responses=? WHERE staff=? AND choice IS NULL AND responses=?')
        .run(JSON.stringify(responses), row.staff, row.responses);
      force(updated.changes === 1, 409, 'Round changed. Check the notice before retrying.');
      return { counted: true };
    }
    force(
      body?.total === responses.length,
      409,
      'More responses arrived. Refresh totals before choosing.',
    );
    force(
      Audience.compare(plan, responses).choices.some((c) => c.id === body.id),
      400,
      'Unknown choice.',
    );
    const saved = db
      .prepare('UPDATE rounds SET choice=? WHERE staff=? AND choice IS NULL AND responses=?')
      .run(body.id, row.staff, row.responses);
    force(saved.changes === 1, 409, 'Round changed. Refresh totals before choosing.');
    return { id: body.id, times: times(body.id) };
  }
  return { create, request, close: () => db.close() };
}
function server(store) {
  return createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    );
    function send(status, v) {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(v));
    }
    try {
      const url = req.url;
      if (url.startsWith('/v1/')) {
        const match = /^Bearer ([gs]_[a-f0-9]{64})$/.exec(req.headers.authorization || '');
        force(match, 401, 'Use a valid private link.');
        let body;
        if (req.method === 'POST') {
          force(/^application\/json(?:;|$)/i.test(req.headers['content-type'] || ''), 415, 'Send JSON.');
          let raw = '';
          req.setEncoding('utf8');
          for await (const part of req) {
            raw += part;
            force(raw.length <= 1024, 413, 'Body too large.');
          }
          try {
            body = JSON.parse(raw);
          } catch {
            force(false, 400, 'Invalid JSON.');
          }
        }
        return send(200, store.request(match[1], req.method, url.slice(4), body));
      }
      if (url === '/') {
        res.writeHead(302, { location: '/community.html' });
        res.end();
        return;
      }
      const f = url.slice(1);
      force(
        req.method === 'GET' && (allowed.has(f) || /^assets\/[a-z-]+\.(?:svg|png|ttf|txt)$/i.test(f)),
        404,
        'File not found.',
      );
      const data = fs.readFileSync(path.join(__dirname, f));
      res.writeHead(200, { 'Content-Type': types[f.split('.').pop()] });
      res.end(data);
    } catch (e) {
      send(e.status || 500, { error: e.status ? e.message : 'Could not process this request.' });
    }
  });
}
if (require.main === module) {
  process.umask(0o077);
  const [mode, source] = process.argv.slice(2);
  const port = Number(process.env.PORT || 8787);
  const store = open(process.env.DATABASE || 'audience.sqlite');
  if (mode === 'create') {
    const input = source
      ? JSON.parse(fs.readFileSync(source, 'utf8'))
      : Audience.simulation(require('./samples.js')).plan;
    const keys = store.create(input);
    const host = (process.env.ORIGIN || 'http://127.0.0.1:' + port).replace(/\/$/, '');
    for (const [role, key] of Object.entries(keys)) console.log(role, host + '/community.html#' + key);
    store.close();
  } else if (mode === 'serve') {
    server(store).listen(port, process.env.HOST || '127.0.0.1', () =>
      console.log('Audience service ready on port', port),
    );
  } else {
    store.close();
    console.error('Use create [week.json] or serve');
    process.exitCode = 1;
  }
}
module.exports = { open, server };
