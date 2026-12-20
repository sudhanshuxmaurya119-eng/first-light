import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

export function dashboard() {
  return createServer(async (req,res)=>{
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'");
    const files = new Map([['/',['dashboard.html','text/html']],['/app.js',['dashboard-client.mjs','text/javascript']],['/shift',['runs/night/shift.json','application/json']]]);
    const route = files.get(req.url);
    if (!route || req.method !== 'GET') return res.writeHead(404).end();
    try {
      const content = await readFile(new URL(route[0],import.meta.url));
      res.writeHead(200,{'Content-Type':route[1]+'; charset=utf-8'}).end(content);
    } catch {
      res.writeHead(503).end();
    }
  });
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  dashboard().listen(4177,'127.0.0.1');
}
