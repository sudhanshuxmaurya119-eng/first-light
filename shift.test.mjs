import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { cycle } from './shift.mjs';
import { render } from './report.mjs';

test('abrupt worker exit preserves capture and completed replay skips proposal', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'first-light-check-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  writeFileSync(join(dir,'analysis.json'),JSON.stringify({analysis:{revision:'example'}}));
  writeFileSync(join(dir,'issues.json'),'{"issues":[]}');
  const proc = spawnSync(process.execPath, ['--input-type=module','-e',`
    import { cycle } from './shift.mjs';
    const dir = process.argv[1];
    await cycle(dir, async()=>({dir,status:'OK'}), ()=>process.kill(process.pid,'SIGKILL'));
  `,dir], {timeout:20000});
  assert.notEqual(proc.status,0);
  const fail = () => assert.fail('repeated completed work');
  const row = await cycle(dir,fail,async()=>({status:'idle'}));
  assert.equal(row.count,0);
  assert.deepEqual(await cycle(dir,fail,fail),row);
});

test('report escapes input, counts a patch once, preserves failed checks',()=>{
  const row={result:{patch:'candidate.patch',reason:'<script>bad</script>'}};
  const html=render({started:new Date().toISOString(),rows:[row,row,{failure:'unavailable'}]});
  assert.ok(!html.includes('<script>'));
  assert.ok(html.includes('Distinct patches</small><b>1'));
  assert.ok(html.includes('unavailable'));
});
