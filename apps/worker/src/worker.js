// NTE 코멘트 중계 서버 (Cloudflare Workers)
// 브라우저 ↔ 이 서버 ↔ GitHub(비공개 저장소 comments/<캐릭터>.json). GitHub 토큰은 이 서버의 비밀 변수에만 있고 사이트 코드에는 없습니다.
// 본문(v, d)은 브라우저에서 이미 AES-GCM 으로 암호화돼 오므로 이 서버도 평문을 보지 못합니다.
// 글쓴이 확인: 브라우저가 가진 비밀값 k 의 해시(u)가 글에 붙고, 수정·삭제는 k 를 보내야만 됩니다(k 는 저장하지 않음).
//
// 필요한 설정(Workers 대시보드 → Settings → Variables and Secrets)
//   GITHUB_TOKEN     (Secret) 코멘트 저장소 하나에만 Contents 읽기·쓰기 권한을 준 토큰
//   REPO             (Text)   예: mio-catt/nte-comments
//   ALLOWED_ORIGINS  (Text)   예: https://mio-catt.github.io   (쉼표로 여러 개)
//   BOARD_PATTERN    (Text, 선택) 허용할 게시판 ID 정규식. 예: ^(party|p\d{2,3})$  — 비우면 형식(영문·숫자·_-, 40자)만 검사
//
// 저장 파일 처리 원칙: 파일이 없으면(404) 새로 만들고, 있는데 읽거나 해석할 수 없으면 쓰지 않고 503(corrupt)으로 멈춥니다.
//   (손상된 파일 위에 새 글만 덮어써서 기존 글이 사라지는 일을 막기 위해서예요. 복구는 저장소의 해당 파일 이력에서 하면 됩니다.)

const CID = /^[A-Za-z0-9_-]{1,40}$/, ID = /^[A-Za-z0-9]{1,40}$/, KEY = /^[0-9a-f]{32}$/;
const IV = /^[A-Za-z0-9+/]{16}$/, B64 = /^[A-Za-z0-9+/]+={0,2}$/;
const MAX_ITEMS = 1000, MAX_BYTES = 900000, MIN_GAP_MS = 6000, TTL_MS = 15000;
const MAX_BODY = 8192, GH_TIMEOUT_MS = 8000, MAX_CACHE = 100;
const mem = new Map(); // cid -> {at, sha, items}  (최대 MAX_CACHE 게시판)
const gen = new Map(); // cid -> 쓰기 세대. 조회 도중 쓰기가 끝났다면 그 조회 결과는 캐시에 넣지 않음
const bump = cid => gen.set(cid, (gen.get(cid) || 0) + 1);
function remember(cid, rec) { mem.delete(cid); mem.set(cid, rec); while (mem.size > MAX_CACHE) mem.delete(mem.keys().next().value); }
const fail = (code, status) => { const e = new Error(code); e.code = code; e.status = status; return e; };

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
  return fetch('https://api.github.com/repos/' + env.REPO + path, { method, body, signal: AbortSignal.timeout(GH_TIMEOUT_MS), headers: { Authorization: 'Bearer ' + env.GITHUB_TOKEN, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'nte-comments-worker', 'Content-Type': 'application/json' } });
}
function parseStored(j) { // GitHub 파일 응답 -> items. 해석할 수 없으면 corrupt(쓰기 금지)
  if (typeof j.content !== 'string' || !j.content) { if (j.size > 0) throw fail('too_big', 502); throw fail('corrupt', 503); }
  let o;
  try { const bin = atob(j.content.replace(/\s/g, '')), a = Uint8Array.from(bin, c => c.charCodeAt(0)); o = JSON.parse(new TextDecoder().decode(a)); } catch (e) { throw fail('corrupt', 503); }
  if (!o || typeof o !== 'object' || !Array.isArray(o.items) || o.items.some(x => !x || typeof x !== 'object' || typeof x.i !== 'string')) throw fail('corrupt', 503);
  return o.items;
}
async function load(env, cid, fresh) {
  const m = mem.get(cid); if (!fresh && m && Date.now() - m.at < TTL_MS) return m;
  for (let n = 0; ; n++) {
    const g0 = gen.get(cid) || 0;
    const r = await gh(env, 'GET', '/contents/comments/' + cid + '.json');
    let rec;
    if (r.status === 404) rec = { at: Date.now(), sha: null, items: [] };
    else if (!r.ok) throw fail('upstream', 502);
    else { let j; try { j = await r.json(); } catch (e) { throw fail('upstream', 502); } rec = { at: Date.now(), sha: j.sha, items: parseStored(j) }; }
    if ((gen.get(cid) || 0) === g0) { remember(cid, rec); return rec; } // 조회 중에 쓰기가 끝났다면 낡은 결과일 수 있어 다시 읽음
    if (n >= 2) return rec; // 계속 바뀌는 중이면 캐시하지 않고 그대로 돌려줌
  }
}
async function save(env, cid, items, sha) {
  const u8 = new TextEncoder().encode(JSON.stringify({ items })); if (u8.length > MAX_BYTES) throw fail('full', 507); let bin = ''; for (const b of u8) bin += String.fromCharCode(b);
  const body = { message: 'comments ' + cid, content: btoa(bin) }; if (sha) body.sha = sha;
  const r = await gh(env, 'PUT', '/contents/comments/' + cid + '.json', JSON.stringify(body));
  if (!r.ok) { // 409 = 다른 쓰기와 겹침(재시도), 422 중 sha 문제도 같은 뜻. 그 밖의 422 는 고칠 수 없는 입력 오류라 재시도하지 않음
    let t = ''; try { t = await r.text(); } catch (e) {}
    const e = fail('upstream', 502); e.gh = r.status; e.conflict = r.status === 409 || (r.status === 422 && /sha/i.test(t)); throw e;
  }
  bump(cid); // 저장이 성공했으면(응답 본문을 못 읽더라도) 캐시를 무효화
  let j = null; try { j = await r.json(); } catch (e) {}
  if (j && j.content && j.content.sha) remember(cid, { at: Date.now(), sha: j.content.sha, items }); else mem.delete(cid);
}
async function mutate(env, cid, fn) { // 읽고-고치고-쓰기, 동시 쓰기 충돌 시 재시도. 결과가 그대로면 쓰지 않음
  for (let n = 0; ; n++) {
    const f = await load(env, cid, true);
    const out = fn(f.items.slice()); if (out.error) return out;
    if (JSON.stringify(out.items) === JSON.stringify(f.items)) return out; // 변화 없음: 저장소에 쓰지 않음
    try { await save(env, cid, out.items, f.sha); return out; }
    catch (e) { if (e.conflict && n < 3) { await new Promise(r => setTimeout(r, 250 + Math.random() * 500)); continue; } throw e; }
  }
}
const str = (x, re) => typeof x === 'string' && re.test(x); // 문자열일 때만 정규식 검사(숫자·배열이 문자열처럼 통과하는 것 방지)
const clean = it => ({ i: it.i, k: it.k, t: it.t, v: it.v, d: it.d, e: it.e, u: it.u, p: it.p, g: it.g, up: it.up, dn: it.dn });
const sid = u => u.slice(0, 12); // 좋아요·싫어요 표시용 짧은 번호

export default {
  async fetch(req, env) {
    const { h, allowed } = cors(req, env), url = new URL(req.url), p = url.pathname.split('/').filter(Boolean);
    if (req.method === 'OPTIONS') return new Response(null, { status: allowed ? 204 : 403, headers: h });
    if (p[0] !== 'c' || !p[1] || !CID.test(p[1]) || (env.BOARD_PATTERN && !new RegExp(env.BOARD_PATTERN).test(p[1]))) return json({ error: 'not_found' }, 404, h);
    const cid = p[1];
    try {
      if (req.method === 'GET' && p.length === 2) {
        const f = await load(env, cid, false);
        return json({ items: f.items.filter(x => x && x.k === cid).map(clean) }, 200, h);
      }
      if (!allowed) return json({ error: 'forbidden_origin' }, 403, h); // 쓰기는 허용된 사이트에서만
      const len = Number(req.headers.get('Content-Length')); if (len > MAX_BODY) return json({ error: 'too_large' }, 413, h);
      let b; try { const txt = await req.text(); if (txt.length > MAX_BODY) return json({ error: 'too_large' }, 413, h); b = JSON.parse(txt); } catch (e) { return json({ error: 'bad_json' }, 400, h); }
      if (!b || typeof b !== 'object' || Array.isArray(b) || typeof b.k !== 'string' || !KEY.test(b.k)) return json({ error: 'bad_key' }, 400, h);
      const u = await pub(b.k);
      if (req.method === 'POST' && p.length === 2) {
        const it = b.item;
        if (!it || typeof it !== 'object' || Array.isArray(it) || !str(it.i, ID) || !str(it.v, IV) || typeof it.d !== 'string' || it.d.length < 24 || it.d.length > 4000 || !B64.test(it.d)) return json({ error: 'bad_item' }, 400, h);
        if (it.p !== undefined && !str(it.p, ID)) return json({ error: 'bad_item' }, 400, h);
        const r = await mutate(env, cid, list => {
          const now = Date.now();
          const same = list.find(x => x.i === it.i); // 같은 작업 ID 의 재전송: 내용이 같으면 이미 저장된 것으로 보고 성공(중복 글 방지), 다르면 충돌
          if (same) return same.u === u && same.v === it.v && same.d === it.d ? { items: list } : { error: 'dup', status: 409 };
          if (list.length >= MAX_ITEMS) return { error: 'full', status: 507 };
          if (list.some(x => x.u === u && now - x.t < MIN_GAP_MS)) return { error: 'too_fast', status: 429 };
          const o = { i: it.i, k: cid, t: now, v: it.v, d: it.d, u };
          if (it.p) { // 답글: 답글에 단 답글은 맨 위 코멘트 아래로 모음(한 단계만)
            const par = list.find(x => x.i === it.p);
            if (!par || par.g) return { error: 'gone', status: 404 };
            o.p = par.p || par.i;
          }
          list.push(o); return { items: list };
        });
        return r.error ? json({ error: r.error }, r.status, h) : json({ items: r.items.map(clean) }, 200, h);
      }
      if ((req.method === 'PUT' || req.method === 'DELETE') && p.length === 3 && ID.test(p[2])) {
        const id = p[2];
        if (req.method === 'PUT' && (!str(b.v, IV) || typeof b.d !== 'string' || b.d.length < 24 || b.d.length > 4000 || !B64.test(b.d))) return json({ error: 'bad_item' }, 400, h);
        const r = await mutate(env, cid, list => {
          const ix = list.findIndex(x => x.i === id);
          if (ix < 0) return { error: 'gone', status: 404 };
          if (list[ix].u !== u) return { error: 'not_yours', status: 403 };
          if (list[ix].g) return { error: 'gone', status: 404 };
          if (req.method === 'DELETE') {
            const par = list[ix].p, hasKids = list.some(x => x.p === id);
            if (hasKids) list[ix] = { i: list[ix].i, k: cid, t: list[ix].t, v: '', d: '', u: list[ix].u, g: 1 }; // 답글이 달려 있으면 '삭제된 코멘트'로 남김
            else list.splice(ix, 1);
            if (par) { const pi = list.findIndex(x => x.i === par); if (pi >= 0 && list[pi].g && !list.some(x => x.p === par)) list.splice(pi, 1); }
          } else list[ix] = { ...list[ix], v: b.v, d: b.d, e: Date.now() };
          return { items: list };
        });
        return r.error ? json({ error: r.error }, r.status, h) : json({ items: r.items.map(clean) }, 200, h);
      }
      if (req.method === 'POST' && p.length === 4 && p[3] === 'vote' && ID.test(p[2])) { // 좋아요·싫어요: v = 'up' | 'down' | 'none'
        if (!['up', 'down', 'none'].includes(b.v)) return json({ error: 'bad_item' }, 400, h);
        const id = p[2], me = sid(u);
        const r = await mutate(env, cid, list => {
          const ix = list.findIndex(x => x.i === id);
          if (ix < 0 || list[ix].g) return { error: 'gone', status: 404 };
          if (list[ix].u === u) return { error: 'self_vote', status: 403 };
          const up = (list[ix].up || []).filter(x => x !== me), dn = (list[ix].dn || []).filter(x => x !== me);
          if (b.v === 'up') up.push(me); else if (b.v === 'down') dn.push(me);
          const sk = a => a.slice().sort().join(',');
          if (sk(up) === sk(list[ix].up || []) && sk(dn) === sk(list[ix].dn || [])) return { items: list }; // 이미 같은 선택이면 쓰지 않음
          if (up.length > 5000 || dn.length > 5000) return { error: 'full', status: 507 };
          const o = { ...list[ix] }; if (up.length) o.up = up; else delete o.up; if (dn.length) o.dn = dn; else delete o.dn;
          list[ix] = o; return { items: list };
        });
        return r.error ? json({ error: r.error }, r.status, h) : json({ items: r.items.map(clean) }, 200, h);
      }
      return json({ error: 'not_found' }, 404, h);
    } catch (e) {
      if (e && e.code && e.status) return json({ error: e.code }, e.status, h); // corrupt(503) · full(507) · too_big/upstream(502)
      return json({ error: 'upstream' }, 502, h); // 시간 초과·네트워크 오류 등. 저장 여부를 모를 수 있으니 같은 작업 ID 로 다시 보내도 중복되지 않음
    }
  }
};
