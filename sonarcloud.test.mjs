import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { live } from './sonarcloud.mjs';

const project = 'sudhanshuxmaurya119-eng_first-light';
const analysis = { key: 'scan', revision: 'abc123' };
const page = { issues: [], total: 0 };
const gate = { projectStatus: { status: 'ERROR' } };
function mock(...responses) {
  const latest = `project_analyses/search?project=${project}`;
  const paths = [latest, `issues/search?componentKeys=${project}&resolved=false&ps=500`,
    `qualitygates/project_status?projectKey=${project}`, latest];
  return async (url, options) => {
    assert.equal(url, `https://sonarcloud.io/api/${paths.shift()}`);
    assert.equal(options.credentials, 'omit');
    const body = responses.shift();
    return body instanceof Response ? body : Response.json(body);
  };
}

const scan = { analyses: [analysis] };
test('stable snapshot runs triage and keeps the failing gate separate', async t => {
  const root = process.cwd();
  mkdirSync('runs', { recursive: true });
  const cwd = mkdtempSync(resolve('runs/test-'));
  process.chdir(cwd);
  t.after(() => {
    process.chdir(root);
    rmSync(cwd, { recursive: true });
  });
  const { dir, status, report } = await live(mock(scan, page, gate, scan));
  assert.equal(status, 'ERROR');
  assert.deepEqual(JSON.parse(readFileSync(join(dir, 'analysis.json'))), { project, analysis, gate });
  assert.deepEqual(JSON.parse(readFileSync(join(dir, 'issues.json'))), page);
  const markdown = readFileSync(report, 'utf8');
  assert.match(markdown, /abc123/);
  assert.match(markdown, /0 verified fixes/);
});

test('rejects incomplete snapshots and analysis drift', async () => {
  for (const change of [{ key: 'other' }, { revision: 'other' }]) {
    await assert.rejects(live(mock(scan, page, gate, { analyses: [{ ...analysis, ...change }] })), /changed/);
  }
  await assert.rejects(live(mock(scan, { ...page, total: 501 })), /truncated/);
  await assert.rejects(live(mock({ analyses: [{ key: 'scan' }] })), /revision/);
  await assert.rejects(live(mock(scan, page, {})), /gate status/);
  await assert.rejects(live(mock(new Response(null, { status: 503 }))), /HTTP 503/);
});
