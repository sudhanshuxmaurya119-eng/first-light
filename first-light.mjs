import { AgentWorkflowRunner } from '@future-agi/omega-core/workflow';
import { createHash } from 'node:crypto';
import { appendFileSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseExport, reviewer, verifier, report } from './triage.mjs';

const graph = {
  id: 'first-light', name: 'First Light', outputNodeId: 'verifier',
  nodes: ['reviewer', 'verifier'].map(id => ({ id, kind: 'tool', config: { tool: id } })),
  edges: [{ id: 'handoff', source: 'reviewer', target: 'verifier', kind: 'next' }]
};
const hash = data => createHash('sha256').update(data).digest('hex');
const now = () => new Date().toISOString();

function atomic(path, data) {
  const temp = `${path}.${process.pid}.tmp`;
  writeFileSync(temp, data);
  renameSync(temp, path);
}

export async function run(file, repo, commit, flag) {
  if (!file || !repo?.trim() || !commit?.trim() || (flag && flag !== '--pause')) {
    throw Error('Usage: node first-light.mjs issues.json repository source-commit [--pause]');
  }
  const bytes = readFileSync(file);
  const digest = hash(bytes);
  const dir = join('runs', hash(JSON.stringify(['v1', repo, commit, digest])));
  mkdirSync(dir, { recursive: true });
  const log = (event, details = {}) => appendFileSync(join(dir, 'events.jsonl'),
    JSON.stringify({ at: now(), event, ...details }) + '\n');
  const path = join(dir, 'state.json');
  try {
    let state;
    try {
      state = JSON.parse(readFileSync(path, 'utf8'));
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      state = { repo, commit, digest, started: now(), resumes: 0 };
    }
    const save = () => atomic(path, JSON.stringify(state));
    const input = { input: { issues: parseExport(bytes.toString('utf8')) } };
    if (!state.finished) {
      if (state.checkpoint) state.resumes++;
      save();
      log(state.checkpoint ? 'resume' : 'start', { repo, commit, digest });
      const runner = new AgentWorkflowRunner({
        durability: 'sync', journal: false, // Both tools are pure; replay is safe.
        breakpoints: flag && !state.checkpoint ? { before: ['verifier'] } : undefined,
        onCheckpoint(checkpoint, { workflowRunId }) {
          // Keep the last runnable boundary until the final result is committed.
          if (['after_superstep', 'waiting'].includes(checkpoint.phase) && checkpoint.nextNodeIds.length) {
            state.checkpoint = checkpoint;
            save();
          }
          log('checkpoint', { workflowRunId, phase: checkpoint.phase,
            completed: checkpoint.completedNodeIds, next: checkpoint.nextNodeIds });
        }
      });
      for (const execute of [reviewer, verifier]) {
        runner.runtime.tools.register({ name: execute.name, description: execute.name,
          inputSchema: { type: 'object' }, execute });
      }
      const result = state.checkpoint
        ? await runner.resume(graph, input, { checkpoint: state.checkpoint })
        : await runner.run(graph, input);
      if (result.status === 'waiting' && state.checkpoint) {
        log('paused');
        return join(dir, 'state.json');
      }
      if (result.status !== 'succeeded' || !result.output?.ok ||
          result.output.content?.findings?.length !== input.input.issues.length) {
        throw Error(`Workflow ${result.status}: ${JSON.stringify(result.error ?? result.output)}`);
      }
      state.findings = result.output.content.findings;
      state.finished = now();
      save();
      log('completed', { reviewed: state.findings.length, verified: 0 });
    } else log('reuse');
    const output = join(dir, 'morning.md');
    atomic(output, report(state));
    return output;
  } catch (error) {
    log('failed', { message: error.message });
    throw error;
  }
}

if (import.meta.main) {
  try {
    console.log(await run(...process.argv.slice(2)));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
