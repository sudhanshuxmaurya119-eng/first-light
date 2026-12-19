# First Light

Requires Node 24 and `@future-agi/omega-core` 1.7.0. Tirion with OpenAI Codex assisted development, including the adapter and mock tests. Omega runs two deterministic tool nodes; no Codex setup or API key is needed at runtime.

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
