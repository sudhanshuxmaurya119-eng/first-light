# First Light

Offline triage with Node 24 and `@future-agi/omega-core` 1.7.0 installed. Tirion (Codex) planned and implemented this slice. Omega runs two deterministic tool nodes, not model agents.

```sh
node --test
node first-light.mjs fixtures/issues.json sample demo-commit --pause
node first-light.mjs fixtures/issues.json sample demo-commit
```

The fixture is synthetic test data, not evidence of a scan. For real input replace the three arguments with a local SonarQube issues response (`issues` array), repository identifier and actual source commit. Provenance is caller-supplied, not checked against Git. Only the supplied page is reviewed.

`--pause` stops after review. Repeat without it to resume from the Omega checkpoint. Run one process per input at a time. `runs/<hash>/` holds `state.json`, timestamped `events.jsonl` and, on completion, `morning.md`. The hash covers workflow version, repository, commit and exact export bytes. Issue keys must be unique. Completed reruns reuse results. Keep this directory private: it contains issue text.

Only explicitly open minor/info JavaScript unused-variable smells with a line number outside flagged paths reach manual review. Everything else is deferred. No coverage is assumed. The verifier leaves every finding pending: this slice does not repair code, run candidate tests, fetch analysis or check gates.
