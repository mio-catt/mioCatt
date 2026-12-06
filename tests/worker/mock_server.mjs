// 로컬 시험: GitHub 를 흉내 내는 가짜 fetch 로 worker.js 를 실행하는 작은 서버 (포트 8790)
import http from 'node:http';
import worker from '../../apps/worker/src/worker.js';
const files = {}; let shaN = 0; const log = [];
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, init = {}) => {
  const u = String(url); if (!u.startsWith('https://api.github.com/')) return realFetch(url, init);
  const path = u.split('/contents/')[1]; log.push(init.method + ' ' + path + ' auth=' + (init.headers.Authorization || '').slice(0, 14));
  if (init.headers.Authorization !== 'Bearer SECRET_TOKEN') return new Response('{}', { status: 401 });
  if (init.method === 'GET') return files[path] ? new Response(JSON.stringify({ sha: files[path].sha, content: files[path].content }), { status: 200 }) : new Response('{}', { status: 404 });
  const b = JSON.parse(init.body); const cur = files[path];
  if (cur && b.sha !== cur.sha) return new Response('{}', { status: 409 });
  files[path] = { sha: 's' + (++shaN), content: b.content }; return new Response(JSON.stringify({ content: { sha: files[path].sha } }), { status: 200 });
};
const env = { GITHUB_TOKEN: 'SECRET_TOKEN', REPO: 'o/r', ALLOWED_ORIGINS: process.env.ORIGINS || 'http://localhost:8128' };
http.createServer(async (rq, rs) => {
  const chunks = []; for await (const c of rq) chunks.push(c);
  const req = new Request('http://x' + rq.url, { method: rq.method, headers: rq.headers, body: ['GET', 'HEAD', 'OPTIONS'].includes(rq.method) ? undefined : Buffer.concat(chunks) });
  if (rq.url === '/__log') { rs.end(JSON.stringify({ log, files: Object.keys(files) })); return; }
  const r = await worker.fetch(req, env); const h = {}; r.headers.forEach((v, k) => h[k] = v);
  rs.writeHead(r.status, h); rs.end(Buffer.from(await r.arrayBuffer()));
}).listen(8790, () => console.log('worker test on 8790'));
