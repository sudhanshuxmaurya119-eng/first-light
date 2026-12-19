import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { run } from './first-light.mjs';

const project = 'sudhanshuxmaurya119-eng_first-light';

function gateStatus(value) {
  switch (value) {
    case 'OK': return 'OK';
    case 'WARN': return 'WARN';
    case 'ERROR': return 'ERROR';
    case 'NONE': return 'NONE';
    default: throw Error('Invalid quality gate status');
  }
}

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
  const status = gateStatus(gate?.projectStatus?.status);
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
    const { status } = await live();
    switch (status) {
      case 'OK': console.log('SonarCloud quality gate: OK'); break;
      case 'WARN': console.log('SonarCloud quality gate: WARN'); break;
      case 'ERROR': console.log('SonarCloud quality gate: ERROR'); break;
      case 'NONE': console.log('SonarCloud quality gate: NONE'); break;
    }
  } catch {
    console.error('SonarCloud snapshot or triage failed.');
    process.exitCode = 1;
  }
}
