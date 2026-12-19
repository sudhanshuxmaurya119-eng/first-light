import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { parseExport, reviewer, verifier } from './triage.mjs';

const fixture = resolve('fixtures/issues.json');
const read = path => readFileSync(path, 'utf8');

test('reject malformed exports and duplicate identities; allow zero issues', () => {
  for (const text of ['{', '{}', '{"issues":[null]}']) assert.throws(() => parseExport(text));
  const [issue] = parseExport(read(fixture));
  assert.throws(() => parseExport(JSON.stringify({ issues: [issue, issue] })), /Duplicate/);
  assert.deepEqual(parseExport('{"issues":[]}'), []);
  assert.throws(() => verifier({ ok: false }));
  assert.equal(reviewer({ issues: [{ ...issue, status: 'CLOSED' }] }).findings[0].risk, 'unknown');
});

test('Omega resumes across processes and reuses completed results', t => {
  mkdirSync('runs', { recursive: true });
  const cwd = mkdtempSync(resolve('runs/test-'));
  t.after(() => rmSync(cwd, { recursive: true }));
  const invoke = (...args) => join(cwd, execFileSync(process.execPath,
    [resolve('first-light.mjs'), fixture, 'sample', ...args], { cwd, encoding: 'utf8' }).trim());
  const state = invoke('abc123', '--pause');
  assert.deepEqual(JSON.parse(read(state)).checkpoint.nextNodeIds, ['verifier']);
  const output = invoke('abc123');
  const markdown = read(output);
  assert.match(markdown, /0 verified fixes/);
  assert.match(markdown, /Needs decision[^]*SAMPLE-1[^]*Resolved[^]*Deferred[^]*SAMPLE-2[^]*SAMPLE-3/);
  assert.match(markdown, /Sensitive path/);
  assert.match(markdown, /resumes: 1/);
  assert.equal(read(invoke('abc123')), markdown);
  const events = read(join(dirname(state), 'events.jsonl')).trim().split('\n').map(JSON.parse);
  assert.ok(events.every(e => Number.isFinite(Date.parse(e.at))));
  assert.equal(events.filter(e => e.phase === 'after_superstep' && e.next.includes('verifier')).length, 1);
  assert.equal(events.at(-1).event, 'reuse');
  assert.notEqual(invoke('def456'), output);
});
