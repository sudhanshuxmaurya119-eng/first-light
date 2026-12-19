import { audit } from './audit.mjs';
import { existsSync, readFileSync, mkdirSync, renameSync, writeFileSync, appendFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { live } from './sonarcloud.mjs';
import { repair } from './repair.mjs';
import { render } from './report.mjs';

const read = file => JSON.parse(readFileSync(file, 'utf8'));
const now = () => new Date().toISOString();
function save(file, value) {
  writeFileSync(file + '.tmp', value);
  renameSync(file + '.tmp', file);
}

export async function cycle(folder, capture = live, propose = repair) {
  mkdirSync(folder, { recursive: true });
  const path = folder + '/cycle.json';
  const record = existsSync(path) ? read(path) : { started: now() };
  const persist = () => save(path, JSON.stringify(record));
  if (record.ended) return record;
  if (!record.snapshot) {
    record.snapshot = await capture();
    persist();
  }
  const { dir, status } = record.snapshot;
  record.gate = status;
  record.revision = read(dir + '/analysis.json').analysis.revision;
  record.count = read(dir + '/issues.json').issues.length;
  record.result = await propose({ dir });
  record.ended = now();
  persist();
  return record;
}

async function shift(single) {
  const root = single ? 'runs/check' : 'runs/night';
  mkdirSync(root, { recursive: true });
  const state = root + '/shift.json';
  const session = !single && existsSync(state) ? read(state) : { started: now(), rows: [] };
  const journal = root + '/events.jsonl';
  const log = event => appendFileSync(journal, JSON.stringify({ at: now(), ...event }) + '\n');
  const publish = () => {
    save(state, JSON.stringify(session));
    save(root + '/index.html', render(session));
  };
  if (session.finished) return publish();
  log({ event: session.rows.length ? 'restart' : 'start', pid: process.pid });
  publish();
  const deadline = Date.parse(session.started) + 6 * 3600000;
  for (;;) {
    const index = session.rows.length;
    const started = now();
    log({ event: 'checking', index });
    let row;
    try {
      row = await cycle(root + '/' + Date.parse(session.started) + '-' + index);
    } catch (error) {
      row = { started, ended: now(), failure: String(error.message).slice(0, 180) };
    }
    const slot = Math.floor((Date.parse(started) - Date.parse(session.started)) / 3600000);
    if (!single && row.revision && slot < 6 && !session.rows.some(r => r.slot === slot)) {
      try {
        const review = await audit(root, slot, row.revision);
        if (review) Object.assign(row, { slot, review });
      } catch {
        row.slot = slot;
        row.reviewError = true;
      }
      row.ended = now();
    }
    session.rows.push(row);
    log({ event: 'result', index, ...row });
    if (single || Date.parse(started) >= deadline) session.finished = now();
    publish();
    if (session.finished) break;
    await sleep(Math.min(600000, Math.max(0, deadline - Date.now())));
  }
  log({ event: 'end' });
}

if (import.meta.main) {
  const mutex = createServer(socket => socket.destroy());
  mutex.listen(39872, '127.0.0.1');
  await once(mutex, 'listening');
  try {
    await shift(!process.argv.includes('--night'));
  } finally {
    mutex.close();
  }
}

