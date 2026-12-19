import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { run } from './first-light.mjs';

const project = 'sudhanshuxmaurya119-eng_first-light';

export async function live(request = fetch) {
  async function get(path) {
    const response = await request(`https://sonarcloud.io/api/${path}`, {
      credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(30000)
    });
    if (!response.ok) throw Error(`SonarCloud ${path}: HTTP ${response.status}`);
    return response.json();
  }

  async function latest() {
    const data = await get(`project_analyses/search?project=${project}`);
    const { key, revision } = data?.analyses?.[0] ?? {};
    if (![key, revision].every(value => typeof value === 'string' && value.trim())) {
      throw Error('Missing latest analysis key or revision');
    }
    return { key, revision };
  }

  const analysis = await latest();
  const page = await get(`issues/search?componentKeys=${project}&resolved=false&ps=500`);
  if (!Array.isArray(page?.issues) || page.total !== page.issues.length) {
    throw Error('Invalid or truncated SonarCloud issues page');
  }
  const gate = await get(`qualitygates/project_status?projectKey=${project}`);
  const status = gate?.projectStatus?.status;
  if (typeof status !== 'string' || !status.trim()) throw Error('Missing quality gate status');
  const after = await latest();
  if (analysis.key !== after.key || analysis.revision !== after.revision) {
    throw Error('Latest analysis changed during capture; retry');
  }

  mkdirSync('runs', { recursive: true });
  const dir = mkdtempSync(join('runs', 'sonarcloud-'));
  const file = join(dir, 'issues.json');
  writeFileSync(file, JSON.stringify(page));
  writeFileSync(join(dir, 'analysis.json'), JSON.stringify({ project, analysis, gate }, null, 2));
  const report = await run(file, project, analysis.revision);
  return { dir, status, report };
}

if (import.meta.main) {
  try {
    const { dir, status, report } = await live();
    console.log(`Snapshot: ${dir}\nSonarCloud quality gate: ${status}\nTriage: ${report}`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
