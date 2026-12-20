# First Light

Requires Node 24 and `@future-agi/omega-core` 1.7.0. Tirion with OpenAI Codex assisted development, including the adapter and mock tests. Offline triage uses deterministic Omega nodes and requires no model key.

## Live SonarCloud input

Run `node sonarcloud.mjs` to read the [public First Light project](https://sonarcloud.io/summary/overall?id=sudhanshuxmaurya119-eng_first-light) using built-in `fetch` without credentials. The adapter rejects incomplete pages (500 unresolved issues maximum) and changes to the latest analysis key or revision during capture. It saves `issues.json` and `analysis.json` under `runs/sonarcloud-*/`, then runs triage using the project key and analyzed revision. The CLI prints the observed project quality gate separately from the triage report. A passing gate does not verify any fixes.

## Offline triage and tests

```sh
node --test
node first-light.mjs fixtures/issues.json sample demo-commit --pause
node first-light.mjs fixtures/issues.json sample demo-commit
```

The fixture is synthetic test data, not evidence of a scan. For real input replace the three arguments with a local SonarQube issues response (`issues` array), repository identifier and actual source commit. Provenance is caller-supplied, not checked against Git. Only the supplied page is reviewed.

`--pause` stops after review. Repeat without it to resume from the Omega checkpoint. Run one process per input at a time. `runs/<hash>/` holds `state.json`, timestamped `events.jsonl` and, on completion, `morning.md`. The hash covers workflow version, repository, commit and exact export bytes. Issue keys must be unique. Completed reruns reuse results. Keep this directory private: it contains issue text.

Only explicitly open minor/info JavaScript unused-variable smells with a line number outside flagged paths reach manual review. Everything else is deferred. No coverage is assumed. The verifier leaves every finding pending: triage does not repair code or run candidate tests.

## Run the shift

Use a normal Git clone with origin/main, Node 24 and Git. Run `npm ci` and `node --test`. Install Tirion and configure a model for headless use. Windows uses the default user install. Elsewhere put tirion on PATH. Run from the repository root.

- `node shift.mjs` checks the latest public scan once. Open runs/check/index.html.
- `node shift.mjs --night` checks about every ten minutes for six hours, including a final check. Open runs/night/index.html. Keep the computer awake and online. A timed session ending does not prove six uninterrupted hours. Inspect the actual UTC events, errors and gaps in runs/night/events.jsonl before claiming a qualifying run.
- Restart with the same command after interruption. A finished night stays closed. Archive runs/night under another name before starting a fresh run. Run only one worker per checkout.
- For a separate recovery demonstration use the offline command above or the forced-exit test in shift.test.mjs. Avoid interrupting the qualifying shift.

Omega coordinates a Tirion proposer and independent audit call. Model tools are disabled. Only an eligible unused constant in a tracked top-level module matching the scanned revision can produce a local patch. Checks include syntax and git apply --check. No automatic application, merge, candidate execution or claims of a verified fix. A pending model call after a crash is held for manual review. One eligible issue is considered per scan.

During a night, an additional pair of Omega roles designs and critiques a regression test for one published module per hour. These are suggestions, not executed tests. Up to twelve Tirion calls for these reviews plus eligible repairs use the configured provider and may consume quota. Only origin/main source matching the public scan is used for these reviews. The report is local and refreshes every minute while active.

Tirion built the triage, SonarCloud adapter and repair workflow. Codex contributed setup, orchestration, hourly reviews, reporting and validation.


## Inspect the run

Start the optional read-only viewer with `node dashboard.mjs` and open http://127.0.0.1:4177/ on the same computer. It reads the saved shift every 30 seconds. Times are shown in IST. Codex built this viewer. Tirion implemented the log verifier.

Run `node verify-night.mjs` to check timestamps, gaps, failures and restarts. Exit code 1 means the evidence is incomplete or needs review. The 12-minute gap threshold is a local diagnostic for a ten-minute schedule. A log alone cannot establish that no one intervened.
