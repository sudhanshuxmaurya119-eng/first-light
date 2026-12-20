import test from 'node:test';
import assert from 'node:assert/strict';
import { verifyNight } from './verify-night.mjs';

const event = (event, minutes, index) => ({ event, at: new Date(minutes * 60000).toISOString(), index });
const assess = rows => verifyNight(rows.map(row => JSON.stringify(row)).join('\n') + '\n');
function night() {
  const rows = [event('start', 0)];
  for (let i = 0; i <= 30; i++) {
    rows.push(event('checking', i * 12, i), event('result', i * 12, i));
  }
  return [...rows, event('end', 360)];
}

test('six hours, equal timestamps and exactly twelve minute intervals qualify', () => {
  const rows = night();
  rows[2].review = { file: 'test.js', text: 'idea' };
  rows[2].result = rows[4].result = { patch: 'one.patch' };
  rows[6].result = { patch: 'two.patch' };
  const report = assess(rows);
  assert.equal(report.ready, true);
  assert.equal(report.elapsedMinutes, 360);
  assert.equal(report.results, 31);
  assert.equal(report.aiReviews, 1);
  assert.equal(report.uniqueProposals, 2);
  assert.match(report.caveat, /human inputs/);
});

test('unfinished logs use only observed time, even after six hours', () => {
  for (const cut of [1, 2]) {
    const report = assess(night().slice(0, -cut));
    assert.equal(report.status, 'in-progress');
    assert.equal(report.pendingCheck, cut === 2 ? 30 : null);
    assert.equal(report.elapsedMinutes, 360);
    assert.equal(report.ready, false);
  }
});

test('short activity cannot be extended by end alone', () => {
  const rows = night();
  rows.splice(-3, 2);
  assert.equal(assess(rows).ready, false);
  rows.at(-1).at = rows.at(-2).at;
  assert.equal(assess(rows).ready, false);
});

test('gaps, restarts and failed checks or reviews independently block readiness', () => {
  for (const field of ['gaps', 'restarts', 'failures', 'reviewErrors']) {
    const rows = night();
    if (field === 'gaps') rows.splice(3, 2);
    if (field === 'restarts') rows.splice(3, 0, event('restart', 1));
    if (field === 'failures') rows[2].failure = 'offline';
    if (field === 'reviewErrors') rows[2].reviewError = true;
    const report = assess(rows);
    assert.equal(report.ready, false);
    assert.equal(field === 'gaps' ? report.gaps[0].minutes : report[field], field === 'gaps' ? 24 : 1);
  }
});

test('reject malformed records, bad timestamps and broken event sequences', () => {
  for (const change of [
    rows => rows.shift(), rows => rows.splice(1, 1), rows => rows.splice(2, 1),
    rows => rows.splice(-2, 1), rows => rows.push(event('end', 360)),
    rows => rows.splice(2, 0, event('restart', 0)),
    rows => { rows[2].index = 1; }, rows => { rows[3].event = 'start'; },
    rows => { rows[3].at = 'bad'; }, rows => { rows[4].at = rows[1].at; }
  ]) {
    const rows = night();
    change(rows);
    assert.equal(assess(rows).status, 'invalid');
  }
  for (const text of ['', 'null', JSON.stringify(event('start', 0)) + '\n{']) {
    assert.equal(verifyNight(text).status, 'invalid');
  }
});
