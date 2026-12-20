# First Light · Night Shift submission draft

## Project description

First Light helps maintainers review an overnight shift without reading hundreds of log lines. It checks a public SonarQube analysis against its Git revision, records what needs attention, and proposes a narrowly scoped local patch only when two Tirion calls agree. Omega coordinates the work and saves progress. Even on a clean branch, a test designer and critic review a module each hour and leave an actionable test suggestion. The maintainer decides what to apply.

## Record a 2 minute 45 second walkthrough

| Time | Show | Narration |
| --- | --- | --- |
| 0–15 s | Morning handover, latest scan | What changed while I was asleep? First Light gives me the scanned commit, its quality gate, and the decisions I need to make. |
| 15–40 s | Real Tirion session and the change in 031f53a | I built the workflow with Tirion. During development SonarQube flagged three Git calls that relied on PATH. Tirion changed them to a fixed executable. Here is the diff and the resulting analysis. |
| 40–70 s | Omega graph in audit.mjs, actual review files and AI reviews filter | Omega passes a test designer’s proposal to a critic. In the first review, they suggested testing a second pause request after a checkpoint. This is a test idea awaiting implementation. |
| 70–110 s | Separate terminal running the forced-exit test below, show its code and outcome | I’m stopping a separate test worker after it saves its scan. The next invocation reads that checkpoint. The test would fail if it tried to fetch again. A third call also has to reuse the completed proposal. |
| 110–140 s | Real timestamps and verifier output, then Needs attention filter | Here are the start and last recorded event, completed checks, gaps and errors. The report keeps failed checks visible. A clean scan produces no patch. |
| 140–165 s | SonarQube main, repository and dashboard | The gate covers this commit. Proposed patches are separate and still need human review. The morning handover makes that decision explicit. |

Run the real recovery test in a separate terminal, leaving the overnight worker alone.

```sh
node --test --test-name-pattern="abrupt worker exit" shift.test.mjs
node verify-night.mjs
```

Record the actual shutdown and restart. Label the isolated fixture. Show real Tirion development footage. Record a genuine additional coding task with Tirion if no prior session footage is available. Keep credentials, emails and provider screens out of frame. Show the finished log only after checking its actual duration and gaps. Do not claim an automatic security fix or a merged patch.

## Submission checklist

- [Source](https://github.com/sudhanshuxmaurya119-eng/first-light)
- [SonarQube main](https://sonarcloud.io/summary/overall?id=sudhanshuxmaurya119-eng_first-light&branch=main)
- Confirm registration and latest main gate. Check the completed log for sensitive content before sharing a copy. Keep all original timestamps and disclose any redactions.
- Attach accessible evidence, video under three minutes and feedback. Verify submission receipt.

## Feedback draft

Tirion’s headless mode let us separate proposal and critique, while restricting tool use. On Windows, setup required an interactive terminal and a configured provider profile. Omega checkpoints made restart tests practical. We added our own durable record around external model calls because an interrupted request may already have consumed quota. A cookbook example for that failure case would help.
