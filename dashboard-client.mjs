const el = id => document.getElementById(id);
const systemTheme = matchMedia('(prefers-color-scheme: dark)');
let savedTheme;
try { savedTheme = localStorage.getItem('first-light-theme'); } catch {}
function setTheme(theme) {
  const dark = theme === 'dark';
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  el('theme').setAttribute('aria-pressed', String(dark));
  el('theme').textContent = dark ? '☀ Light mode' : '☾ Dark mode';
}
setTheme(savedTheme === 'dark' || savedTheme === 'light' ? savedTheme : systemTheme.matches ? 'dark' : 'light');
el('theme').addEventListener('click', () => {
  savedTheme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  setTheme(savedTheme);
  try { localStorage.setItem('first-light-theme', savedTheme); } catch {}
});
systemTheme.addEventListener('change', () => {
  if (!savedTheme) setTheme(systemTheme.matches ? 'dark' : 'light');
});
const time = value => new Date(value).toLocaleTimeString('en-GB',{timeZone:'Asia/Kolkata'});
const span = 21600000;
const attention = row => row.failure || row.reviewError || row.count || row.gate !== 'OK' || row.result?.status === 'blocked';
function add(parent,tag,text) {
  const item = document.createElement(tag);
  item.textContent = text;
  parent.append(item);
  return item;
}
let historyRows = [];
let currentShift;
function table() {
  const filter = el('filter').value;
  const body = el('rows');
  const expanded = new Set(Array.from(body.querySelectorAll('details[open]'),d=>d.dataset.key));
  body.replaceChildren();
  for (const row of historyRows.toReversed()) {
    if (filter === 'review' && !row.review || filter === 'attention' && !attention(row)) continue;
    const query = el('search').value.trim().toLowerCase();
    if (query && !JSON.stringify(row).toLowerCase().includes(query)) continue;
    const tr = add(body,'tr','');
    add(tr,'td',time(row.ended));
    add(add(tr,'td',''),'span',row.gate === 'OK' ? 'Passed' : row.gate ?? '—').className = row.gate === 'OK' ? 'status-badge' : 'status-badge warn';
    add(tr,'td',row.count ?? '—');
    const details = add(add(tr,'td',''),'details','');
    details.dataset.key = row.started;
    details.open = expanded.has(row.started);
    add(details,'summary',row.failure ? 'Check failed' : ({idle:'No repair needed',proposed:'Patch proposed',blocked:'Review needed'}[row.result?.status] ?? 'Unknown'));
    add(details,'p',row.failure ?? row.result?.reason);
    if(row.reviewError) add(details,'p','AI review incomplete');
    if(row.result?.patch) add(details,'code',row.result.patch);
  }
  el('empty').textContent = body.children.length ? '' : 'No matching checks yet.';
}
el('filter').addEventListener('change',table);
el('search').addEventListener('input',table);
function update({started,finished,rows}) {
  currentShift = {started,finished,rows};
  historyRows = rows;
  const last = rows.at(-1);
  const first = Date.parse(started);
  const recent = Date.parse(last?.ended ?? started);
  const stale = !finished && Date.now() - recent > 720000;
  const status = finished ? 'Shift ended · verify the log' : stale ? 'No recent check · inspect the worker' : 'Shift in progress';
  el('status').textContent = status + ' · ' + rows.length + (rows.length === 1 ? ' check recorded' : ' checks recorded');
  el('status').className = stale ? 'warn' : '';
  el('clock').textContent = last ? 'Last check at '+time(last.ended)+' IST' : 'Awaiting first scan';
  el('gate').textContent = last?.gate === 'OK' ? 'Passed' : last?.gate ?? '—';
  el('gate').className = last?.gate==='OK'?'ok':'warn';
  el('rev').textContent = last?.revision?.slice(0,7) ?? '';
  el('issues').textContent = last?.count ?? '—';
  el('failed').textContent = rows.filter(r=>r.failure).length;
  el('patches').textContent = new Set(rows.map(r=>r.result?.patch).filter(Boolean)).size;
  el('start').textContent = time(first)+' IST';
  el('end').textContent = time(first+span)+' IST target';
  el('duration').textContent = Math.floor((recent-first)/60000)+' min '+Math.floor((recent-first)%60000/1000)+' sec logged';
  const track = el('timeline');
  track.replaceChildren();
  const pct = t => Math.min(100,100*(t-first)/span)+'%';
  add(track,'i','').style.width=pct(recent);
  el('ideas').replaceChildren();
  el('check-count').textContent=rows.length;
  el('review-count').textContent=rows.filter(row=>row.review).length;
  for(const row of rows.toReversed()){
    const dot=add(track,'span','');
    dot.style.left=pct(Date.parse(row.ended));
    dot.title=time(row.ended)+' · '+(row.gate ?? 'Failed');
    if(attention(row)) dot.className='bad';
    if(row.review){
      const card=add(el('ideas'),'article','');
      card.className='review-card';
      const head=add(card,'div','');
      head.className='review-head';
      add(head,'h3',row.review.file);
      add(head,'time',time(row.ended));
      add(card,'p',row.review.text.replaceAll('**','').replaceAll('`',''));
      add(card,'span','SUGGESTED · NOT EXECUTED').className='review-label';
    }
  }
  if(!rows.some(row=>row.review)) {
    const empty=add(el('ideas'),'p','Your first review will appear here after the agents finish.');
    empty.className='review-intro';
  }
  table();
}
let refreshing=false;
async function refresh() {
  if(refreshing) return;
  refreshing=true;
  el('refresh').disabled=true;
  try {
    const r = await fetch('/shift');
    if(!r.ok) throw Error('No data');
    update(await r.json());
  } catch {
    el('status').textContent='Live data unavailable · showing last known values';
    el('status').className='warn';
  } finally {
    refreshing=false;
    el('refresh').disabled=false;
  }
}
el('refresh').addEventListener('click',refresh);
el('export').addEventListener('click',()=>{
  if(!currentShift) return;
  const url=URL.createObjectURL(new Blob([JSON.stringify(currentShift,null,2)],{type:'application/json'}));
  const link=document.createElement('a');
  link.href=url;
  link.download='first-light-shift.json';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
});
for(const link of document.querySelectorAll('.sidebar nav a')){
  link.addEventListener('click',()=>{
    document.querySelectorAll('.sidebar nav a').forEach(item=>item.classList.remove('active'));
    link.classList.add('active');
  });
}
await refresh();
setInterval(refresh,30000);

