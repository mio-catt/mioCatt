// NTE 코멘트 중계 서버 (Cloudflare Workers)
// 브라우저 ↔ 이 서버 ↔ GitHub(비공개 저장소 comments/<캐릭터>.json). GitHub 토큰은 이 서버의 비밀 변수에만 있고 사이트 코드에는 없습니다.
// 본문(v, d)은 브라우저에서 이미 AES-GCM 으로 암호화돼 오므로 이 서버도 평문을 보지 못합니다.
// 글쓴이 확인: 브라우저가 가진 비밀값 k 의 해시(u)가 글에 붙고, 수정·삭제는 k 를 보내야만 됩니다(k 는 저장하지 않음).
//
// 필요한 설정(Workers 대시보드 → Settings → Variables and Secrets)
//   GITHUB_TOKEN     (Secret) 코멘트 저장소 하나에만 Contents 읽기·쓰기 권한을 준 토큰
//   REPO             (Text)   예: mio-catt/nte-comments
//   ALLOWED_ORIGINS  (Text)   예: https://mio-catt.github.io   (쉼표로 여러 개)

const CID = /^[A-Za-z0-9_-]{1,40}$/, ID = /^[A-Za-z0-9]{1,40}$/, KEY = /^[0-9a-f]{32}$/;
const IV = /^[A-Za-z0-9+/]{16}$/, B64 = /^[A-Za-z0-9+/]+={0,2}$/;
const MAX_ITEMS = 1000, MIN_GAP_MS = 6000, TTL_MS = 15000;
const mem = new Map(); // cid -> {at, sha, items}

function cors(req, env) {
  const o = req.headers.get('Origin') || '', ok = (env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
  const h = { 'Vary': 'Origin', 'Cache-Control': 'no-store' };
  if (ok.includes(o)) { h['Access-Control-Allow-Origin'] = o; h['Access-Control-Allow-Methods'] = 'GET,POST,PUT,DELETE,OPTIONS'; h['Access-Control-Allow-Headers'] = 'Content-Type'; h['Access-Control-Max-Age'] = '86400'; }
  return { h, allowed: ok.includes(o) };
}
const json = (o, status, h) => new Response(JSON.stringify(o), { status, headers: { ...h, 'Content-Type': 'application/json; charset=utf-8' } });
async function pub(k) { // 글쓴이 공개 번호(= 브라우저가 계산하는 값과 같아야 함)
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('nte-cm:' + k));
  return Array.from(new Uint8Array(b).slice(0, 12)).map(x => ('0' + x.toString(16)).slice(-2)).join('');
}
function gh(env, method, path, body) {
  return fetch('https://api.github.com/repos/' + env.REPO + path, { method, body, headers: { Authorization: 'Bearer ' + env.GITHUB_TOKEN, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'nte-comments-worker', 'Content-Type': 'application/json' } });
}
async function load(env, cid, fresh) {
  const m = mem.get(cid); if (!fresh && m && Date.now() - m.at < TTL_MS) return m;
  const r = await gh(env, 'GET', '/contents/comments/' + cid + '.json');
  let rec;
  if (r.status === 404) rec = { at: Date.now(), sha: null, items: [] };
  else if (!r.ok) throw new Error('github ' + r.status);
  else {
    const j = await r.json(); let items = [];
    try { const bin = atob(String(j.content || '').replace(/\s/g, '')), a = Uint8Array.from(bin, c => c.charCodeAt(0)); const o = JSON.parse(new TextDecoder().decode(a)); items = Array.isArray(o.items) ? o.items : []; } catch (e) {}
    rec = { at: Date.now(), sha: j.sha, items };
  }
  mem.set(cid, rec); return rec;
}
async function save(env, cid, items, sha) {
  const u8 = new TextEncoder().encode(JSON.stringify({ items })); let bin = ''; for (const b of u8) bin += String.fromCharCode(b);
  const body = { message: 'comments ' + cid, content: btoa(bin) }; if (sha) body.sha = sha;
  const r = await gh(env, 'PUT', '/contents/comments/' + cid + '.json', JSON.stringify(body));
  if (!r.ok) { const e = new Error('github ' + r.status); e.status = r.status; throw e; }
  const j = await r.json(); mem.set(cid, { at: Date.now(), sha: j.content && j.content.sha, items });
}
async function mutate(env, cid, fn) { // 읽고-고치고-쓰기, 동시 쓰기 충돌 시 재시도
  for (let n = 0; ; n++) {
    const f = await load(env, cid, true);
    const out = fn(f.items.slice()); if (out.error) return out;
    try { await save(env, cid, out.items, f.sha); return out; }
    catch (e) { if ((e.status === 409 || e.status === 422) && n < 3) { await new Promise(r => setTimeout(r, 250 + Math.random() * 500)); continue; } throw e; }
  }
}
const clean = it => ({ i: it.i, k: it.k, t: it.t, v: it.v, d: it.d, e: it.e, u: it.u });

export default {
  async fetch(req, env) {
    const { h, allowed } = cors(req, env), url = new URL(req.url), p = url.pathname.split('/').filter(Boolean);
    if (req.method === 'OPTIONS') return new Response(null, { status: allowed ? 204 : 403, headers: h });
    if (p[0] !== 'c' || !p[1] || !CID.test(p[1])) return json({ error: 'not_found' }, 404, h);
    const cid = p[1];
    try {
      if (req.method === 'GET' && p.length === 2) {
        const f = await load(env, cid, false);
        return json({ items: f.items.filter(x => x && x.k === cid).map(clean) }, 200, h);
      }
      if (!allowed) return json({ error: 'forbidden_origin' }, 403, h); // 쓰기는 허용된 사이트에서만
      let b; try { b = await req.json(); } catch (e) { return json({ error: 'bad_json' }, 400, h); }
      if (!b || typeof b.k !== 'string' || !KEY.test(b.k)) return json({ error: 'bad_key' }, 400, h);
      const u = await pub(b.k);
      if (req.method === 'POST' && p.length === 2) {
        const it = b.item || {};
        if (!ID.test(it.i || '') || !IV.test(it.v || '') || typeof it.d !== 'string' || it.d.length < 24 || it.d.length > 4000 || !B64.test(it.d)) return json({ error: 'bad_item' }, 400, h);
        const r = await mutate(env, cid, list => {
          const now = Date.now();
          if (list.length >= MAX_ITEMS) return { error: 'full', status: 507 };
          if (list.some(x => x.u === u && now - x.t < MIN_GAP_MS)) return { error: 'too_fast', status: 429 };
          if (list.some(x => x.i === it.i)) return { error: 'dup', status: 409 };
          list.push({ i: it.i, k: cid, t: now, v: it.v, d: it.d, u }); return { items: list };
        });
        return r.error ? json({ error: r.error }, r.status, h) : json({ items: r.items.map(clean) }, 200, h);
      }
      if ((req.method === 'PUT' || req.method === 'DELETE') && p.length === 3 && ID.test(p[2])) {
        const id = p[2];
        if (req.method === 'PUT' && (!IV.test(b.v || '') || typeof b.d !== 'string' || b.d.length < 24 || b.d.length > 4000 || !B64.test(b.d))) return json({ error: 'bad_item' }, 400, h);
        const r = await mutate(env, cid, list => {
          const ix = list.findIndex(x => x.i === id);
          if (ix < 0) return { error: 'gone', status: 404 };
          if (list[ix].u !== u) return { error: 'not_yours', status: 403 };
          if (req.method === 'DELETE') list.splice(ix, 1); else list[ix] = { ...list[ix], v: b.v, d: b.d, e: Date.now() };
          return { items: list };
        });
        return r.error ? json({ error: r.error }, r.status, h) : json({ items: r.items.map(clean) }, 200, h);
      }
      return json({ error: 'not_found' }, 404, h);
    } catch (e) { return json({ error: 'upstream' }, 502, h); }
  }
};
