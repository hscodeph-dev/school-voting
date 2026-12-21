// Test-only reverse proxy: exposes PostgREST under /rest/v1 like Supabase does.
import http from 'node:http';
const UPSTREAM = { host: '127.0.0.1', port: 3002 };
http.createServer((req, res) => {
  if (!req.url.startsWith('/rest/v1')) { res.writeHead(404, {'Content-Type':'application/json'}); res.end('{"message":"not found"}'); return; }
  const path = req.url.slice('/rest/v1'.length) || '/';
  const up = http.request({ ...UPSTREAM, path, method: req.method, headers: req.headers }, r => { res.writeHead(r.statusCode, r.headers); r.pipe(res); });
  up.on('error', () => { res.writeHead(503); res.end('{"message":"upstream unavailable"}'); });
  req.pipe(up);
}).listen(3001, () => console.log('proxy on 3001'));
