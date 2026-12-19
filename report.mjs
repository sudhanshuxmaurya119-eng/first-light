function safe(s) {
  return String(s ?? '—').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
}
function time(iso) { return iso?.slice(11,19) ?? '—'; }
function entry(row) {
  const result = row.result ?? {};
  return `<tr class="${row.failure || row.reviewError || row.gate !== 'OK' || row.count ? 'attention' : ''}">
<td>${safe(time(row.ended))}</td><td><code>${safe(row.revision?.slice(0,7))}</code></td>
<td>${safe(row.gate)}</td><td>${safe(row.count)}</td>
<td><strong>${safe(row.failure ? 'Check failed' : result.status)}</strong><br>${safe(row.failure ?? result.reason)}
${result.patch ? '<br>Review file · '+safe(result.patch) : ''}${row.reviewError ? '<br>Test review incomplete' : ''}
${row.review ? '<br><br><strong>Suggested test · '+safe(row.review.file)+'</strong><br>'+safe(row.review.text) : ''}</td></tr>`;
}
export function render({started,finished,rows}) {
  const last = rows.at(-1) ?? {};
  const failures = rows.filter(r=>r.failure).length;
  const patches = new Set(rows.map(r=>r.result?.patch).filter(Boolean));
  const stats = [['Latest gate',last.gate],['Open issues',last.count],['Distinct patches',patches.size],['Failed checks',failures]];
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
${finished ? '' : '<meta http-equiv="refresh" content="60">'}
<title>First Light · Shift report</title>
<style>
*{box-sizing:border-box}body{background:#101827;color:#f2f6fd;margin:0;font:16px/1.55 system-ui}main{max-width:1080px;margin:auto;padding:5vw 4vw}
header,section,nav{display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap}
header{color:#ffd699;letter-spacing:.13em;font:600 14px monospace}a{color:#88e2cc}
h1{font-size:clamp(32px,5vw,60px);letter-spacing:-.05em;margin:36px 0 0}
p,small,td{color:#bac8db}section{margin:32px 0}article{background:#1b293e;border:1px solid #35465d;padding:20px;border-radius:14px;flex:1;min-width:138px}
b{font-size:32px;display:block}button{background:#88e2cc;border:0;border-radius:30px;padding:10px 18px;color:#102639;font-weight:bold;cursor:pointer}
div{overflow:auto}table{width:100%;border-collapse:collapse;text-align:left;font-size:14px}td,th{padding:14px 10px;border-bottom:1px solid #344359;vertical-align:top}strong{color:#88e2cc}.attention strong{color:#ffc483}td:last-child{min-width:190px;overflow-wrap:anywhere}
#focus:checked~div tr:not(.attention):has(td){display:none}label{cursor:pointer}footer{margin-top:28px}code{font-size:14px}
</style><main><header>◒ FIRST LIGHT / NIGHT SHIFT <span>${finished?'ENDED':'IN PROGRESS'} · UTC</span></header>
<h1>Morning handover</h1>
<p>first-light / main · Started ${safe(started.slice(0,19).replace('T',' '))} UTC · Latest result ${safe(time(last.ended))} UTC</p>
<section>${stats.map(([label,value])=>`<article><small>${label}</small><b>${safe(value)}</b></article>`).join('')}</section>
<nav><h2>Checks (${rows.length})</h2><a href="https://sonarcloud.io/summary/overall?id=sudhanshuxmaurya119-eng_first-light">Open SonarQube ↗</a></nav>
<input type="checkbox" id="focus"> <label for="focus">Only checks needing attention</label>
<div><table><thead><tr><th>UTC</th><th>Commit</th><th>Gate</th><th>Issues</th><th>Outcome</th></tr></thead>
<tbody>${rows.toReversed().map(entry).join('')}</tbody></table></div>
<footer><small>Gate status applies to the scanned commit. Proposed patches require review. No changes are merged automatically.</small></footer></main></html>`;
}

