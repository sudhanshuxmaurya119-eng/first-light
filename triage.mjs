export function parseExport(text) {
  const data = JSON.parse(text.replace(/^\uFEFF/, ''));
  if (!Array.isArray(data?.issues)) throw Error('Expected a SonarQube issues array');
  const keys = new Set();
  return data.issues.map(issue => {
    for (const field of ['key', 'component', 'rule', 'message']) {
      if (typeof issue?.[field] !== 'string' || !issue[field].trim()) throw Error(`Invalid issue ${field}`);
    }
    const { key, component, rule, message, severity, type, line } = issue;
    if (keys.has(key)) throw Error(`Duplicate issue ${key}`);
    keys.add(key);
    return { key, component, rule, message, severity: String(severity ?? 'UNKNOWN'),
      type: String(type ?? 'UNKNOWN'), status: String(issue.issueStatus ?? issue.status ?? 'UNKNOWN'),
      line: Number.isSafeInteger(line) && line > 0 ? line : null };
  });
}

function classify(issue) {
  const { status, component, type, severity, rule, line } = issue;
  if (status !== 'OPEN') return ['unknown', 'Not explicitly open'];
  if (/auth|secret|credential|password|payment|security|token|\.env|lock\.|config|\.github/i.test(component)) {
    return ['high', 'Sensitive path'];
  }
  if (type !== 'CODE_SMELL' || !['MINOR', 'INFO'].includes(severity)) {
    return ['elevated', 'Outside minor maintenance scope'];
  }
  if (!line || !/\.[cm]?js$/.test(component) || rule !== 'javascript:S1481') {
    return ['unknown', 'Ambiguous change or location'];
  }
  return ['low', 'Review unused variable for side effects; test coverage unknown'];
}

export function reviewer({ issues }) {
  return { findings: Array.from(issues, issue => {
    const [risk, reason] = classify(issue);
    return { ...issue, risk, reason };
  }) };
}

export function verifier({ ok, content }) {
  if (!ok || !Array.isArray(content?.findings)) throw Error('Missing reviewer evidence');
  // A source snapshot cannot prove a candidate passed tests or fresh analysis.
  return { findings: Array.from(content.findings, finding => ({ ...finding,
    disposition: finding.risk === 'low' ? 'Needs decision' : 'Deferred', verification: 'pending'
  })) };
}

function literal(value) {
  return '`' + String(value).replace(/[\r\n`\u2028\u2029]/g, ' ').trim() + '`';
}

export function report({ repo, commit, digest, findings, started, finished, resumes }) {
  const lines = ['# First Light — morning report', '',
    `Repository ${literal(repo)} · declared source ${literal(commit)}`,
    '', `Local export SHA-256: ${literal(digest)}`, '',
    `Started ${started} · finished ${finished} · resumes: ${resumes}`, '',
    `${findings.length} exported findings · 0 verified fixes. Only supplied issues were reviewed.`, '',
    'Verification pending: no patch or diff, no tests run against a candidate, no after-analysis, analysis link or quality gate evidence.', ''];
  for (const section of ['Needs decision', 'Resolved', 'Deferred', 'Failed']) {
    lines.push(`## ${section}`, '');
    const rows = findings.filter(x => x.disposition === section);
    if (!rows.length) lines.push('None.');
    for (const x of rows) {
      lines.push(`- ${literal(x.key)} ${literal(x.rule)} at ${literal(x.component + (x.line ? ':' + x.line : ''))} — ${literal(x.message)}`,
        `  - Before: ${literal(x.status)}, ${literal(x.severity)}. Risk: ${x.risk}. ${x.reason}. Verification: ${x.verification}.`);
    }
    lines.push('');
  }
  return lines.join('\n');
}
