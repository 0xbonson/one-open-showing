'use strict';
const fs = require('node:fs');
const audience = require('./audience.js');
const [file, answers, choice] = process.argv.slice(2);
function read(name) {
  if (fs.statSync(name).size > 100000) throw Error('Input exceeds 100 KB.');
  return JSON.parse(fs.readFileSync(name, 'utf8'));
}
try {
  const data = file
    ? { plan: read(file), responses: answers ? read(answers) : [] }
    : audience.simulation(require('./samples.js'));
  const report = audience.compare(data.plan, data.responses);
  console.log(JSON.stringify(choice ? audience.draft(report, choice) : report, null, 2));
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
