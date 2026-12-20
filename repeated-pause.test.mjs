import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { run } from './first-light.mjs';

const read = path => readFileSync(path, 'utf8');

test('a second --pause resumes the verifier and writes the report', async t => {
  const original = process.cwd();
  const cwd = mkdtempSync(join(tmpdir(), 'repeated-pause-'));
  t.after(() => {
    process.chdir(original);
    rmSync(cwd, { recursive: true });
  });
  process.chdir(cwd);

  const { issues: [issue] } = JSON.parse(read(new URL('./fixtures/issues.json', import.meta.url)));
  const key = `PAUSE-${randomUUID()}`;
  writeFileSync('issues.json', JSON.stringify({ issues: [{ ...issue, key }] }));
  const pause = () => run('issues.json', 'sample', 'abc123', '--pause');

  const state = await pause();
  assert.equal(basename(state), 'state.json');
  assert.deepEqual(JSON.parse(read(state)).checkpoint.nextNodeIds, ['verifier']);

  const report = await pause();
  assert.equal(report, join(dirname(state), 'morning.md'));
  assert.ok(read(report).includes(key));
  assert.equal(JSON.parse(read(state)).resumes, 1);
});
