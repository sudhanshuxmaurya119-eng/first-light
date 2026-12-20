import { readFileSync } from 'node:fs';

const minute = 60_000;
const target = 360 * minute;

export function verifyNight(text) {
  const errors = [], gaps = [], patches = new Set();
  let start, previous, lastResult, pending = false, ended = false;
  let results = 0, restarts = 0, failures = 0, aiReviews = 0, reviewErrors = 0;
  const lines = text.split(/\r?\n/);
  if (lines.at(-1) === '') lines.pop();
  for (const [i, line] of lines.entries()) {
    const error = message => errors.push(`Line ${i + 1}: ${message}`);
    let row;
    try {
      row = JSON.parse(line);
    } catch {
      error('invalid or incomplete JSON');
      continue;
    }
    const at = typeof row?.at === 'string' ? Date.parse(row.at) : Number.NaN;
    if (!Number.isFinite(at) || new Date(at).toISOString() !== row.at) {
      error('invalid event timestamp');
      continue;
    }
    if (at < previous) error('timestamp moved backwards');
    if (at - previous > 12 * minute) {
      gaps.push({ from: new Date(previous).toISOString(), to: row.at, minutes: (at - previous) / minute });
    }
    previous = at;
    if (ended) {
      error('event after end');
      continue;
    }
    if (start === undefined) {
      if (row.event === 'start') start = at;
      else error('expected start');
      continue;
    }
    switch (row.event) {
      case 'restart':
        restarts++;
        if (pending) error(`restart interrupted check ${results}`);
        pending = false;
        break;
      case 'checking':
        if (pending || row.index !== results) error(`unexpected check; next index ${results}`);
        else pending = true;
        break;
      case 'result':
        if (!pending || row.index !== results) {
          error(`unmatched result; next index ${results}`);
          break;
        }
        pending = false;
        results++;
        lastResult = at;
        if (Object.hasOwn(row, 'failure')) failures++;
        if (row.review) aiReviews++;
        if (row.reviewError) reviewErrors++;
        if (typeof row.result?.patch === 'string' && row.result.patch) patches.add(row.result.patch);
        break;
      case 'end':
        if (pending || !results) error('end without completed check');
        ended = true;
        break;
      default:
        error('unexpected event');
    }
  }
  if (start === undefined) errors.push('Missing start');
  const elapsedMinutes = start === undefined ? 0 : (previous - start) / minute;
  // A delayed end marker must not supply missing activity time.
  const ready = ended && !errors.length && lastResult - start >= target &&
    !restarts && !gaps.length && !failures && !reviewErrors;
  return {
    status: errors.length ? 'invalid' : ended ? 'ended' : 'in-progress',
    ready, elapsedMinutes, results, pendingCheck: pending ? results : null,
    restarts, gaps, failures, aiReviews, reviewErrors, uniqueProposals: patches.size, errors,
    caveat: 'Logs alone cannot prove there were no human inputs.'
  };
}

if (import.meta.main) {
  try {
    const report = verifyNight(readFileSync('runs/night/events.jsonl', 'utf8'));
    console.log(JSON.stringify(report, null, 2));
    if (!report.ready) process.exitCode = 1;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}

