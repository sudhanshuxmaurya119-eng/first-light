import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { repair } from './repair.mjs';

const project = 'sudhanshuxmaurya119-eng_first-light';
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const source = 'const unused = 42;\nexport const kept = 1;\n';
function setup(t, text = source) {
  const root = process.cwd();
  mkdirSync('runs', { recursive: true });
  const cwd = mkdtempSync(resolve('runs/repair-test-'));
  t.after(() => {
    process.chdir(root);
    rmSync(cwd, { recursive: true });
  });
  // Borrow objects read-only; all refs and the fixture tree live in the temp repo.
  const objects = resolve(git('rev-parse', '--git-path', 'objects'));
  const head = git('rev-parse', 'HEAD');
  process.chdir(cwd);
  git('init', '--quiet');
  writeFileSync('.git/objects/info/alternates', objects.replaceAll('\\', '/') + '\n');
  git('update-ref', 'HEAD', head);
  git('config', 'core.autocrlf', 'false');
  writeFileSync('example.mjs', text);
  git('add', 'example.mjs');
  git('replace', git('rev-parse', 'HEAD^{tree}'), git('write-tree'));
  const revision = git('rev-parse', 'HEAD');
  const issue = { key: 'A', component: `${project}:example.mjs`, rule: 'javascript:S1481',
    status: 'OPEN', type: 'CODE_SMELL', severity: 'MINOR', line: 1, message: 'unused' };
  const dir = 'snapshot';
  mkdirSync(dir);
  return (issues = [issue], rev = revision) => {
    writeFileSync(`${dir}/analysis.json`, JSON.stringify({ project, analysis: { revision: rev, key: 'scan' } }));
    writeFileSync(`${dir}/issues.json`, JSON.stringify({ issues, total: issues.length }));
    return { dir, issue };
  };
}

test('Omega proposes and audits once; reusable patch leaves source untouched', async t => {
  const snapshot = setup(t);
  const { issue } = snapshot();
  const input = snapshot([issue, { ...issue, key: 'B' }]);
  const calls = [];
  const ask = async ({ role }) => {
    calls.push(role);
    return role === 'proposer' ? 'DELETE 1' : 'APPROVE';
  };
  const result = await repair(input, { ask });
  assert.equal(result.status, 'proposed', result.reason);
  assert.deepEqual(await repair(input, { ask }), result);
  assert.deepEqual(calls, ['proposer', 'auditor']);
  git('apply', '--check', result.patch);
  assert.match(readFileSync(result.patch, 'utf8'), /^-const unused = 42;$/m);
  assert.equal(readFileSync('example.mjs', 'utf8'), source);
});

test('idle, stale, sensitive, foreign, nested, elevated and dirty inputs never call AI', async t => {
  const snapshot = setup(t);
  const { issue } = snapshot();
  let calls = 0;
  const run = input => repair(input, { ask: () => { calls++; } });
  assert.equal((await run(snapshot([]))).status, 'idle');
  assert.equal((await run(snapshot([issue], 'stale'))).status, 'blocked');
  for (const component of [`${project}:secret.mjs`, 'other:example.mjs', `${project}:../example.mjs`]) {
    assert.equal((await run(snapshot([{ ...issue, component }]))).patch, null);
  }
  assert.equal((await run(snapshot([{ ...issue, severity: 'MAJOR' }]))).patch, null);
  writeFileSync('example.mjs', source + '\n');
  assert.equal((await run(snapshot())).patch, null);
  assert.equal(calls, 0);
});

test('rejects references, side effects and template contents', async t => {
  const snapshot = setup(t, 'const used = 1;\nuse(used);\nconst effect = run();\nconst s = `\nconst fake = 3;\n`;\n');
  const { issue } = snapshot();
  let calls = 0;
  for (const line of [1, 3, 5]) {
    assert.equal((await repair(snapshot([{ ...issue, line }]), { ask: () => calls++ })).patch, null);
  }
  assert.equal(calls, 0);
});

test('invalid proposal, veto and interrupted audit remain closed without replay', async t => {
  const snapshot = setup(t);
  const { issue } = snapshot();
  for (const key of ['invalid', 'veto', 'interrupt']) {
    const calls = [];
    const ask = ({ role }) => {
      calls.push(role);
      if (key === 'invalid') return 'DELETE 1\n+run()';
      if (role === 'proposer') return 'DELETE 1';
      if (key === 'interrupt') throw Error('interrupted');
      return 'REJECT';
    };
    const input = snapshot([{ ...issue, key }]);
    for (let i = 0; i < 2; i++) assert.equal((await repair(input, { ask })).patch, null);
    assert.deepEqual(calls, key === 'invalid' ? ['proposer'] : ['proposer', 'auditor']);
  }
});
