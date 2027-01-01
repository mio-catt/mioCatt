// NTE 코멘트 중계 서버 (Cloudflare Workers)
// 브라우저 ↔ 이 서버 ↔ GitHub(비공개 저장소 comments/<캐릭터>.json). GitHub 토큰은 이 서버의 비밀 변수에만 있고 사이트 코드에는 없습니다.
// 본문(v, d)은 브라우저에서 이미 AES-GCM 으로 암호화돼 오므로 이 서버도 평문을 보지 못합니다.
// 글쓴이 확인: 브라우저가 가진 비밀값 k 의 해시(u)가 글에 붙고, 수정·삭제는 k 를 보내야만 됩니다(k 는 저장하지 않음).
//
// 필요한 설정(Workers 대시보드 → Settings → Variables and Secrets)
//   GITHUB_TOKEN     (Secret) 코멘트 저장소 하나에만 Contents 읽기·쓰기 권한을 준 토큰
//   REPO             (Text)   예: mio-catt/nte-comments
//   ALLOWED_ORIGINS  (Text)   예: https://nteworld.cloud   (끝에 / 없이, 쉼표로 여러 개)
//   ADMIN_HASH       (Secret, 선택) 관리자 삭제용. 설정하면 관리자 표식을 가진 사이트가 남의 코멘트를 지울 수 있어요(지운 자리는 g:2 '수감'으로 남음). 값 만드는 법: apps/worker/README.md · tools/deploy/maint_key.mjs
//   BOARD_PATTERN    (Text, 선택) 허용할 게시판 ID 정규식. 예: ^(party|p\d{2,3}|play|pinkpus|karma|illusion|customParty)$ (설정하면 play·pinkpus·karma·illusion·customParty 포함 필수) — 비우면 형식(영문·숫자·_-, 40자)만 검사
//
// 저장 파일 처리 원칙: 파일이 없으면(404) 새로 만들고, 있는데 읽거나 해석할 수 없으면 쓰지 않고 503(corrupt)으로 멈춥니다.
//   (손상된 파일 위에 새 글만 덮어써서 기존 글이 사라지는 일을 막기 위해서예요. 복구는 저장소의 해당 파일 이력에서 하면 됩니다.)
//
// 건의사항 보관(POST /feedback, 2026-12-23~): 건의사항 모달이 Web3Forms(이메일) 와 동시에 이 주소로도 보내요.
//   Web3Forms 가 스팸으로 오분류해 메일이 안 가도(화면엔 성공으로 떠요) 이 저장소의 feedback/*.json 파일로는 100% 남아요.
//   GITHUB_TOKEN 의 Contents 권한만으로 동작해요(새 권한 필요 없음). 목록 화면은 없고, 저장소를 열어 직접 확인해요.

const CID = /^[A-Za-z0-9_-]{1,40}$/, ID = /^[A-Za-z0-9]{1,40}$/, KEY = /^[0-9a-f]{32}$/;
const IV = /^[A-Za-z0-9+/]{16}$/, B64 = /^[A-Za-z0-9+/]+={0,2}$/;
const MAX_ITEMS = 1000, MAX_BYTES = 900000, MIN_GAP_MS = 6000, TTL_MS = 15000;
const MAX_BODY = 8192, GH_TIMEOUT_MS = 8000, MAX_CACHE = 100;
const FB_TI = 200, FB_CAT = 40, FB_DS = 2000; // 건의사항 글자수 한도(모달의 300자 제한보다 넉넉히)
const mem = new Map(); // cid -> {at, sha, items}  (최대 MAX_CACHE 게시판)
const gen = new Map(); // cid -> 쓰기 세대. 조회 도중 쓰기가 끝났다면 그 조회 결과는 캐시에 넣지 않음
const bump = cid => gen.set(cid, (gen.get(cid) || 0) + 1);
function remember(cid, rec) { mem.delete(cid); mem.set(cid, rec); while (mem.size > MAX_CACHE) mem.delete(mem.keys().next().value); }
// 요청 종류별 사용 한도(최선 노력: 이 Worker 인스턴스의 메모리 안에서만 세므로 인스턴스가 여러 개면 한도도 나뉘어요. 엄격한 보장이 필요하면 Cloudflare 의 Rate Limiting 규칙을 함께 쓰세요).
//   조회(GET)는 접속 주소(IP)별, 쓰기(등록·수정·삭제·투표)는 작성자 키별로 1분에 세는 횟수. 기본값은 env.RATE_READ / env.RATE_WRITE(정수)로 바꿀 수 있어요.
//   등록의 6초 간격 제한(too_fast)은 별도로 그대로 적용됩니다. 한도를 넘으면 429 rate_limited + Retry-After.
const RATE_DEFAULT = { read: 120, write: 40 }, RATE_WINDOW_MS = 60000, RATE_MAX_KEYS = 5000;
const rate = new Map(); // `${kind}|${who}` -> 최근 요청 시각 배열
function throttle(env, kind, who, now = Date.now()) { // 0 = 통과, 양수 = 기다려야 하는 ms
  const max = Number(kind === 'read' ? env.RATE_READ : env.RATE_WRITE) || RATE_DEFAULT[kind], key = kind + '|' + who;
  const a = (rate.get(key) || []).filter(t => now - t < RATE_WINDOW_MS);
  if (a.length >= max) { rate.set(key, a); return Math.max(1000, RATE_WINDOW_MS - (now - a[0])); }
  a.push(now); rate.delete(key); rate.set(key, a);
  while (rate.size > RATE_MAX_KEYS) rate.delete(rate.keys().next().value);
  return 0;
}
// 배포 확인용: 지금 돌고 있는 Worker 가 어느 규칙 묶음인지 알려 줘요(저장소의 코드와 대조해 '배포를 깜빡했는지' 확인). 규칙을 바꿀 때 이 값도 같이 올립니다.
const WORKER_VERSION = '2027-01-02.1';
const FEATURES = ['corrupt-guard', 'work-id-replay', 'rev-check', 'duplicate-candidate-check', 'rate-limit', 'body-limit', 'github-timeout', 'admin-delete', 'feedback-relay'];
const metaInfo = env => ({ contestEnd:SEASON2_END, ...(env.VIDEOS ? { contestVideo:true } : {}), service: 'nte-comments', version: WORKER_VERSION, features: FEATURES, limits: { maxItems: MAX_ITEMS, maxBodyBytes: MAX_BODY, minGapMs: MIN_GAP_MS, readPerMin: Number(env.RATE_READ) || RATE_DEFAULT.read, writePerMin: Number(env.RATE_WRITE) || RATE_DEFAULT.write }, boardAllowList: !!env.BOARD_PATTERN });
const clientIp = req => req.headers.get('CF-Connecting-IP') || 'unknown';
const fail = (code, status) => { const e = new Error(code); e.code = code; e.status = status; return e; };

function cors(req, env) {
  const o = req.headers.get('Origin') || '', ok = (env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
  const h = { 'Vary': 'Origin', 'Cache-Control': 'no-store' };
  if (ok.includes(o)) { h['Access-Control-Allow-Origin'] = o; h['Access-Control-Allow-Methods'] = 'GET,POST,PUT,PATCH,DELETE,OPTIONS'; h['Access-Control-Allow-Headers'] = 'Content-Type,X-Author-Key'; h['Access-Control-Max-Age'] = '86400'; }
  return { h, allowed: ok.includes(o) };
}
const json = (o, status, h) => new Response(JSON.stringify(o), { status, headers: { ...h, 'Content-Type': 'application/json; charset=utf-8' } });
async function pub(k) { // 글쓴이 공개 번호(= 브라우저가 계산하는 값과 같아야 함)
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('nte-cm:' + k));
  return Array.from(new Uint8Array(b).slice(0, 12)).map(x => ('0' + x.toString(16)).slice(-2)).join('');
}
const ADM = /^[0-9a-f]{64}$/;
async function isAdmin(env, tok) { // 관리자 확인: 요청이 보낸 표식 tok 의 sha256('nte-adm-srv:' + tok) 이 비밀 변수 ADMIN_HASH 와 같아야 해요(같은 길이 비교, 값은 저장·기록하지 않음)
  const want = String(env.ADMIN_HASH || '').toLowerCase();
  if (typeof tok !== 'string' || !ADM.test(tok) || !ADM.test(want)) return false;
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('nte-adm-srv:' + tok)), got = Array.from(new Uint8Array(b)).map(x => ('0' + x.toString(16)).slice(-2)).join('');
  let d = 0; for (let i = 0; i < 64; i++) d |= got.charCodeAt(i) ^ want.charCodeAt(i);
  return d === 0;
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
    const out = await fn(f.items.slice()); if (out.error) return out;
    if (JSON.stringify(out.items) === JSON.stringify(f.items)) return out; // 변화 없음: 저장소에 쓰지 않음
    try { await save(env, cid, out.items, f.sha); return out; }
    catch (e) { if (e.conflict && n < 3) { await new Promise(r => setTimeout(r, 250 + Math.random() * 500)); continue; } throw e; }
  }
}
const str = (x, re) => typeof x === 'string' && re.test(x); // 문자열일 때만 정규식 검사(숫자·배열이 문자열처럼 통과하는 것 방지)
const clean = it => ({ ...(it.clip ? { clip:it.clip } : {}), i: it.i, k: it.k, t: it.t, v: it.v, d: it.d, e: it.e, u: it.u, p: it.p, g: it.g, up: it.up, dn: it.dn, r: REV(it) }); // r: 수정 번호. 수정할 때 보던 번호를 rev 로 보내면 그 사이 다른 수정이 있었는지 검사해요
const sid = u => u.slice(0, 12); // 좋아요·싫어요 표시용 짧은 번호

// ── 쓰기 규칙: 구형(/c/…)과 새 API(/api/v1/…)가 같은 함수를 부릅니다(저장 규칙의 단일 정본) ──
const SEASON2_END = Date.parse('2027-02-03T00:00:00+09:00');
const contestClosed = (cid, now) => cid === 'customParty' && now >= SEASON2_END;
const REV = it => it.r || 1; // 수정 번호(리비전). 예전 글은 필드가 없으니 1
function applyAdd(list, cid, now, u, it, pm) { // it: {i, v, d, p?}  pm: 파티 슬롯 정보(선택)
  const same = list.find(x => x.i === it.i); // 같은 작업 ID 의 재전송: 내용이 같으면 이미 저장된 것으로 보고 성공(중복 글 방지), 다르면 충돌
  if (same) return same.u === u && same.v === it.v && same.d === it.d ? { items: list, item: same, replayed: true } : { error: 'dup', status: 409 };
  if (!it.p && contestClosed(cid, now)) return { error: 'closed', status: 403 };
  if (list.length >= MAX_ITEMS) return { error: 'full', status: 507 };
  const recent = list.find(x => x.u === u && now - x.t < MIN_GAP_MS);
  if (recent) return { error: 'too_fast', status: 429, wait: MIN_GAP_MS - (now - recent.t) };
  const o = { i: it.i, k: cid, t: now, v: it.v, d: it.d, u };
  if (it.p) { // 답글: 답글에 단 답글은 맨 위 코멘트 아래로 모음(한 단계만)
    const par = list.find(x => x.i === it.p);
    if (!par || par.g) return { error: 'gone', status: 404 };
    o.p = par.p || par.i;
  }
  if (pm) o.pm = pm;
  list.push(o); return { items: list, item: o };
}
function applyEdit(list, cid, id, u, v, d, rev, pm) { // rev: 보던 시점의 수정 번호(구형 요청은 없음 = 검사 생략)
  const ix = list.findIndex(x => x.i === id);
  if (ix < 0) return { error: 'gone', status: 404 };
  if (list[ix].u !== u) return { error: 'not_yours', status: 403 };
  if (list[ix].g) return { error: 'gone', status: 404 };
  if (rev !== undefined && rev !== REV(list[ix])) return { error: 'rev', status: 409, currentRev: REV(list[ix]) };
  const now = Date.now();
  if (!list[ix].p && contestClosed(cid, now)) return { error: 'closed', status: 403 };
  const o = { ...list[ix], v, d, e: now, r: REV(list[ix]) + 1 };
  if (pm) o.pm = pm; else delete o.pm; // 본문이 바뀌었는데 슬롯 정보를 안 주면 검색에서 빼서 낡은 정보가 남지 않게 함
  list[ix] = o; return { items: list, item: o };
}
// 관리자 삭제(admin=true 이고 남의 글일 때): 내용만 비우고 자리는 남겨요(g:2, 화면에는 '수감된 댓글입니다.'). 답글이면 부모 아래 자리(p)도 그대로.
// g:1 은 작성자가 직접 지운 자리('삭제된 코멘트입니다.', 답글이 모두 사라지면 같이 사라져요), g:2 는 관리자가 지운 자리(답글과 상관없이 남아요).
function applyDelete(list, cid, id, u, admin) {
  const ix = list.findIndex(x => x.i === id);
  if (ix < 0) return { error: 'gone', status: 404 };
  if (admin && list[ix].u !== u) {
    if (list[ix].g) return { error: 'gone', status: 404 };
    const o = list[ix], tomb = list[ix] = { i: o.i, k: cid, t: o.t, v: '', d: '', u: o.u, g: 2, r: REV(o) + 1, ...(o.p ? { p: o.p } : {}) };
    return { items: list, item: tomb };
  }
  if (list[ix].u !== u) return { error: 'not_yours', status: 403 };
  if (list[ix].g) return { error: 'gone', status: 404 };
  const par = list[ix].p, hasKids = list.some(x => x.p === id); let tomb = null;
  if (hasKids) tomb = list[ix] = { i: list[ix].i, k: cid, t: list[ix].t, v: '', d: '', u: list[ix].u, g: 1, r: REV(list[ix]) + 1 }; // 답글이 달려 있으면 '삭제된 코멘트'로 남김
  else list.splice(ix, 1);
  if (par) { const pi = list.findIndex(x => x.i === par); if (pi >= 0 && list[pi].g === 1 && !list.some(x => x.p === par)) list.splice(pi, 1); } // 작성자가 지운 빈 자리만 정리(관리자가 지운 자리 g:2 는 남겨요)
  return { items: list, item: tomb };
}
function applyVote(list, id, u, value) { // value: 'up' | 'down' | 'none'
  const me = sid(u), ix = list.findIndex(x => x.i === id);
  if (ix < 0 || list[ix].g) return { error: 'gone', status: 404 };
  if (list[ix].u === u) return { error: 'self_vote', status: 403 };
  const up = (list[ix].up || []).filter(x => x !== me), dn = (list[ix].dn || []).filter(x => x !== me);
  if (value === 'up') up.push(me); else if (value === 'down') dn.push(me);
  const sk = a => a.slice().sort().join(',');
  if (sk(up) === sk(list[ix].up || []) && sk(dn) === sk(list[ix].dn || [])) return { items: list, item: list[ix] }; // 이미 같은 선택이면 쓰지 않음
  if (up.length > 5000 || dn.length > 5000) return { error: 'full', status: 507 };
  const o = { ...list[ix] }; if (up.length) o.up = up; else delete o.up; if (dn.length) o.dn = dn; else delete o.dn;
  list[ix] = o; return { items: list, item: o };
}

// ── 새 API (/api/v1) ──
// 글 ID: '<게시판>.<작업키>' (게시판 안에서만 유일한 작업키를 공개 ID 로 쓰려고 게시판 이름을 붙임). 파티 글은 게시판 'party'.
// 작성자 확인: 요청 헤더 X-Author-Key(브라우저의 비밀값 k). 공개 응답에는 추천·비추천을 한 사람의 번호를 싣지 않고 개수와 '내 선택'만 줍니다.
// 오류: { error: { code, message, retryable, field?, retryAfterMs?, currentRev? } }
const PARTY = 'party';
const V1_ERR = { gone: ['not_found', 404, false, '대상을 찾을 수 없어요'], not_yours: ['not_author', 403, false, '작성자만 할 수 있어요'], dup: ['duplicate_key', 409, false, '같은 작업 키로 다른 내용이 이미 저장돼 있어요'],
  full: ['board_full', 507, false, '더 저장할 수 없어요'], too_fast: ['rate_limited', 429, true, '잠시 뒤에 다시 시도해 주세요'], self_vote: ['self_vote', 403, false, '내 글에는 투표할 수 없어요'], rev: ['revision_conflict', 409, false, '그 사이 다른 곳에서 수정됐어요. 다시 불러온 뒤 고쳐 주세요'] };
const SORTS = { new: [['t', -1], ['i', -1]], old: [['t', 1], ['i', 1]], up: [['up', -1], ['t', -1], ['i', -1]], comments: [['kids', -1], ['t', -1], ['i', -1]] };
const b64u = s => btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => atob(s.replace(/-/g, '+').replace(/_/g, '/'));
function parsePid(s) { const x = typeof s === 'string' ? s.indexOf('.') : -1; if (x < 1) return null; const cid = s.slice(0, x), i = s.slice(x + 1); return CID.test(cid) && ID.test(i) ? { cid, i } : null; }
function checkMeta(m) { // 파티 슬롯 정보(평문): 검색·정렬용. 본문(암호문)과 별개로, 형식이 맞을 때만 저장
  if (!m || typeof m !== 'object' || Array.isArray(m) || typeof m.ti !== 'string' || !m.ti.trim() || m.ti.length > 40 || !Array.isArray(m.m) || m.m.length < 1 || m.m.length > 4) return null;
  const out = [];
  for (const s of m.m) {
    if (!s || !Array.isArray(s.o) || s.o.length < 1 || s.o.length > 4 || (s.r !== undefined && (typeof s.r !== 'string' || s.r.length > 12))) return null;
    const o = [], seen = new Set(); for (const q of s.o) { if (!Array.isArray(q) || !str(q[0], CID) || !Number.isInteger(q[1]) || q[1] < 0 || q[1] > 6 || seen.has(q[0])) return null; seen.add(q[0]); o.push([q[0], q[1]]); } // 한 슬롯에 같은 후보를 두 번 넣으면(돌파 조건이 달라 우선순위가 충돌) 받지 않아요
    out.push({ r: s.r || '', o });
  }
  return { ti: m.ti, m: out };
}
const need = pm => Math.max(...pm.m.map(s => Math.min(...s.o.map(q => q[1])))); // 각 슬롯에서 요구 돌파가 가장 낮은 후보를 골랐을 때 필요한 가장 높은 돌파
function view(it, me, kids) {
  const up = it.up || [], dn = it.dn || [], s = me ? sid(me) : '';
  const o = { id: it.k + '.' + it.i, boardId: it.k, workKey: it.i, parentId: it.p ? it.k + '.' + it.p : null, authorId: it.u, createdAt: it.t, editedAt: typeof it.e === 'number' ? it.e : null, rev: REV(it), deleted: !!it.g,
    iv: it.g ? '' : it.v, data: it.g ? '' : it.d, counts: { up: up.length, down: dn.length }, replyCount: kids };
  if (me) { o.mine = it.u === me; o.myVote = up.includes(s) ? 'up' : dn.includes(s) ? 'down' : null; }
  if (it.k === PARTY && !it.p) o.meta = it.pm || null;
  return o;
}
function pageOf(rows, sort, q) { // 정렬 기준 + 글 ID 를 함께 써서 같은 시각의 글에서도 안정적으로 넘김. 커서는 '마지막으로 본 위치'(번호 위치가 아님)
  const spec = SORTS[sort], bad = (m, f) => ({ bad: { field: f, message: m } });
  let limit = 20; if (q.get('limit') !== null) { limit = Number(q.get('limit')); if (!Number.isInteger(limit) || limit < 1 || limit > 100) return bad('limit 은 1~100 의 정수여야 해요', 'query.limit'); }
  const cmp = (a, bv) => { for (let n = 0; n < spec.length; n++) { const x = a[n], y = bv[n]; if (x !== y) return (x < y ? -1 : 1) * spec[n][1]; } return 0; };
  const keyOf = r => spec.map(([k]) => r[k]);
  rows.sort((a, b) => cmp(keyOf(a), keyOf(b)));
  const c = q.get('cursor');
  if (c) {
    let o; try { o = JSON.parse(unb64u(c)); } catch (e) { return bad('cursor 가 올바르지 않아요', 'query.cursor'); }
    if (!o || o.s !== sort || !Array.isArray(o.v) || o.v.length !== spec.length || o.v.some((x, n) => typeof x !== (spec[n][0] === 'i' ? 'string' : 'number'))) return bad('cursor 가 올바르지 않거나 정렬 기준이 달라요', 'query.cursor');
    rows = rows.filter(r => cmp(keyOf(r), o.v) > 0);
  }
  const more = rows.length > limit; rows = rows.slice(0, limit);
  return { rows, next: more && rows.length ? b64u(JSON.stringify({ s: sort, v: keyOf(rows[rows.length - 1]) })) : null };
}
const rowsOf = (items, pick) => { const kids = {}; for (const x of items) if (x.p && !x.g) kids[x.p] = (kids[x.p] || 0) + 1; return items.filter(pick).map(it => ({ it, t: it.t, i: it.i, up: (it.up || []).length, kids: kids[it.i] || 0 })); };

async function v1(req, env, p, h, allowed) {
  const E = (code, status, retryable, message, extra) => json({ error: { code, message, retryable, ...extra } }, status, h);
  const bad = (field, message) => E('invalid_request', 400, false, message, { field });
  const fromApply = r => { const [code, status, retry, msg] = V1_ERR[r.error]; return E(code, status, retry, msg, r.wait ? { retryAfterMs: r.wait } : r.currentRev ? { currentRev: r.currentRev } : undefined); };
  const board = cid => CID.test(cid) && (!env.BOARD_PATTERN || new RegExp(env.BOARD_PATTERN).test(cid));
  const r = p.slice(2), m = req.method, q = new URL(req.url).searchParams;
  try {
    // 작성자 키(선택: 읽을 때는 '내 선택' 표시용, 쓸 때는 필수)
    let me = null; const raw = req.headers.get('X-Author-Key');
    if (raw !== null) { if (!KEY.test(raw)) return bad('header.X-Author-Key', 'X-Author-Key 형식이 올바르지 않아요'); me = await pub(raw); }
    const write = m !== 'GET';
    if (write) {
      if (!allowed) return E('forbidden_origin', 403, false, '허용되지 않은 사이트예요');
      if (!me) return E('author_key_required', 401, false, '작성자 키(X-Author-Key)가 필요해요', { field: 'header.X-Author-Key' });
    }
    { const w = write ? throttle(env, 'write', me) : throttle(env, 'read', clientIp(req)); if (w) return E('rate_limited', 429, true, '요청이 너무 많아요. 잠시 뒤 다시 시도해 주세요', { retryAfterMs: w }); }
    let b = {};
    if (write && m !== 'DELETE') {
      const len = Number(req.headers.get('Content-Length')); if (len > MAX_BODY) return E('too_large', 413, false, '요청이 너무 커요');
      try { const txt = await req.text(); if (txt.length > MAX_BODY) return E('too_large', 413, false, '요청이 너무 커요'); b = JSON.parse(txt); } catch (e) { return E('invalid_json', 400, false, 'JSON 을 읽을 수 없어요'); }
      if (!b || typeof b !== 'object' || Array.isArray(b)) return bad('body', '본문은 객체여야 해요');
    }
    const body = () => { // 암호문 본문 검사(서버는 내용을 읽지 못해요)
      if (!str(b.iv, IV)) return bad('body.iv', 'iv 형식이 올바르지 않아요');
      if (typeof b.data !== 'string' || b.data.length < 24 || b.data.length > 4000 || !B64.test(b.data)) return bad('body.data', 'data 형식이나 길이가 올바르지 않아요');
      return null;
    };
    const rev = () => Number.isInteger(b.rev) && b.rev >= 1 ? null : bad('body.rev', '조회 당시의 rev(1 이상의 정수)가 필요해요');
    const key = () => str(b.workKey, ID) ? null : bad('body.workKey', 'workKey 형식이 올바르지 않아요(영문·숫자 40자 이하)');
    const out = (res, status, it, items, extra) => json({ item: view(it, me, items.filter(x => x.p === it.i && !x.g).length), ...extra }, status, h);
    const isTop = it => it.k === PARTY && !it.p; // 파티 글 자체
    const guard = (list, i, party) => { const it = list.find(x => x.i === i); return it && !it.g && isTop(it) === party; }; // 댓글 API 는 파티 글을, 파티 API 는 댓글을 건드리지 않게

    // ── 목록·작성: 캐릭터 댓글 ──
    if (r[0] === 'characters' && r[2] === 'comments' && r.length === 3) {
      const cid = r[1]; if (!board(cid) || cid === PARTY) return E('not_found', 404, false, '알 수 없는 게시판이에요');
      if (m === 'GET') {
        const sort = q.get('sort') || 'new'; if (!SORTS[sort] || sort === 'comments') return bad('query.sort', 'sort 는 new · old · up 중 하나예요');
        const f = await load(env, cid, false), items = f.items.filter(x => x && x.k === cid), pg = pageOf(rowsOf(items, x => !x.p), sort, q);
        if (pg.bad) return bad(pg.bad.field, pg.bad.message);
        return json({ items: pg.rows.map(x => view(x.it, me, x.kids)), nextCursor: pg.next }, 200, h);
      }
      if (m === 'POST') {
        const e = key() || body(); if (e) return e;
        const res = await mutate(env, cid, list => applyAdd(list, cid, Date.now(), me, { i: b.workKey, v: b.iv, d: b.data }));
        return res.error ? fromApply(res) : out(res, res.replayed ? 200 : 201, res.item, res.items, { replayed: !!res.replayed });
      }
    }

    // ── 댓글 하나·답글·추천 ──
    if (r[0] === 'comments') {
      const id = parsePid(r[1]); if (!id || !board(id.cid)) return E('not_found', 404, false, '알 수 없는 글이에요');
      const { cid, i } = id, party = false, sub = r[2];
      if (!sub && r.length === 2 && m === 'PATCH') {
        const e = rev() || body(); if (e) return e;
        const res = await mutate(env, cid, list => guard(list, i, party) || list.some(x => x.i === i && x.g) ? applyEdit(list, cid, i, me, b.iv, b.data, b.rev) : { error: 'gone', status: 404 });
        return res.error ? fromApply(res) : out(res, 200, res.item, res.items);
      }
      if (!sub && r.length === 2 && m === 'DELETE') {
        const res = await mutate(env, cid, list => guard(list, i, party) || list.some(x => x.i === i && x.g) ? applyDelete(list, cid, i, me) : { error: 'gone', status: 404 });
        return res.error ? fromApply(res) : json({ id: r[1], deleted: true, tombstone: !!res.item }, 200, h);
      }
      if (sub === 'replies' && r.length === 3 && m === 'GET') {
        const sort = q.get('sort') || 'old'; if (!SORTS[sort] || sort === 'comments') return bad('query.sort', 'sort 는 new · old · up 중 하나예요');
        const f = await load(env, cid, false), items = f.items.filter(x => x && x.k === cid);
        if (!items.some(x => x.i === i && isTop(x) === party)) return E('not_found', 404, false, '알 수 없는 글이에요');
        const pg = pageOf(rowsOf(items, x => x.p === i), sort, q); if (pg.bad) return bad(pg.bad.field, pg.bad.message);
        return json({ items: pg.rows.map(x => view(x.it, me, 0)), nextCursor: pg.next }, 200, h);
      }
      if (sub === 'replies' && r.length === 3 && m === 'POST') {
        const e = key() || body(); if (e) return e;
        const res = await mutate(env, cid, list => guard(list, i, party) ? applyAdd(list, cid, Date.now(), me, { i: b.workKey, v: b.iv, d: b.data, p: i }) : { error: 'gone', status: 404 });
        return res.error ? fromApply(res) : out(res, res.replayed ? 200 : 201, res.item, res.items, { replayed: !!res.replayed });
      }
      if (sub === 'vote' && r.length === 3 && (m === 'PUT' || m === 'DELETE')) {
        if (m === 'PUT' && !['up', 'down'].includes(b.value)) return bad('body.value', 'value 는 up 또는 down 이에요');
        const res = await mutate(env, cid, list => guard(list, i, party) ? applyVote(list, i, me, m === 'PUT' ? b.value : 'none') : { error: 'gone', status: 404 });
        return res.error ? fromApply(res) : out(res, 200, res.item, res.items);
      }
    }

    // ── 파티 ──
    if (r[0] === 'parties') {
      if (r.length === 1 && m === 'GET') {
        const sort = q.get('sort') || 'up'; if (!SORTS[sort]) return bad('query.sort', 'sort 는 up · new · old · comments 중 하나예요');
        const chars = q.get('char') ? q.get('char').split(',') : []; if (chars.some(c => !CID.test(c))) return bad('query.char', 'char 는 캐릭터 ID 를 쉼표로 이은 값이에요');
        let maxA = null; if (q.get('maxAwakening') !== null) { maxA = Number(q.get('maxAwakening')); if (!Number.isInteger(maxA) || maxA < 0 || maxA > 6) return bad('query.maxAwakening', 'maxAwakening 은 0~6 의 정수예요'); }
        const filtering = chars.length > 0 || maxA !== null;
        const f = await load(env, PARTY, false), items = f.items.filter(x => x && x.k === PARTY);
        let excluded = 0;
        const rows = rowsOf(items, x => {
          if (x.p || x.g) return false;
          if (!filtering) return true;
          if (!x.pm) { excluded++; return false; } // 슬롯 정보가 없는 예전 글은 조건 검색에서 빠져요(응답의 unindexedExcluded 로 알림)
          return chars.every(c => x.pm.m.some(s => s.o.some(q2 => q2[0] === c))) && (maxA === null || need(x.pm) <= maxA);
        });
        const pg = pageOf(rows, sort, q); if (pg.bad) return bad(pg.bad.field, pg.bad.message);
        return json({ items: pg.rows.map(x => view(x.it, me, x.kids)), nextCursor: pg.next, ...(filtering ? { unindexedExcluded: excluded } : {}) }, 200, h);
      }
      if (r.length === 1 && m === 'POST') {
        const meta = checkMeta(b.meta), e = key() || body(); if (e) return e;
        if (!meta) return bad('body.meta', 'meta 는 { ti: 제목, m: [ { r, o: [[캐릭터ID, 돌파0~6], …] }, … ] } 형식이에요(슬롯 1~4개, 후보 1~4개)');
        const res = await mutate(env, PARTY, list => applyAdd(list, PARTY, Date.now(), me, { i: b.workKey, v: b.iv, d: b.data }, meta));
        return res.error ? fromApply(res) : out(res, res.replayed ? 200 : 201, res.item, res.items, { replayed: !!res.replayed });
      }
      const id = parsePid(r[1]); if (!id || id.cid !== PARTY) return E('not_found', 404, false, '알 수 없는 파티예요');
      const i = id.i, party = true, sub = r[2];
      if (!sub && r.length === 2 && m === 'GET') {
        const f = await load(env, PARTY, false), items = f.items.filter(x => x && x.k === PARTY), it = items.find(x => x.i === i && isTop(x));
        return it ? out(null, 200, it, items) : E('not_found', 404, false, '알 수 없는 파티예요');
      }
      if (!sub && r.length === 2 && m === 'PATCH') {
        const meta = checkMeta(b.meta), e = rev() || body(); if (e) return e;
        if (!meta) return bad('body.meta', 'meta 형식이 올바르지 않아요');
        const res = await mutate(env, PARTY, list => guard(list, i, party) ? applyEdit(list, PARTY, i, me, b.iv, b.data, b.rev, meta) : { error: 'gone', status: 404 });
        return res.error ? fromApply(res) : out(res, 200, res.item, res.items);
      }
      if (!sub && r.length === 2 && m === 'DELETE') {
        const res = await mutate(env, PARTY, list => guard(list, i, party) ? applyDelete(list, PARTY, i, me) : { error: 'gone', status: 404 });
        return res.error ? fromApply(res) : json({ id: r[1], deleted: true, tombstone: !!res.item }, 200, h);
      }
      if (sub === 'comments' && r.length === 3 && m === 'GET') {
        const sort = q.get('sort') || 'old'; if (!SORTS[sort] || sort === 'comments') return bad('query.sort', 'sort 는 new · old · up 중 하나예요');
        const f = await load(env, PARTY, false), items = f.items.filter(x => x && x.k === PARTY);
        if (!items.some(x => x.i === i && isTop(x))) return E('not_found', 404, false, '알 수 없는 파티예요');
        const pg = pageOf(rowsOf(items, x => x.p === i), sort, q); if (pg.bad) return bad(pg.bad.field, pg.bad.message);
        return json({ items: pg.rows.map(x => view(x.it, me, 0)), nextCursor: pg.next }, 200, h);
      }
      if (sub === 'comments' && r.length === 3 && m === 'POST') {
        const e = key() || body(); if (e) return e;
        const res = await mutate(env, PARTY, list => guard(list, i, party) ? applyAdd(list, PARTY, Date.now(), me, { i: b.workKey, v: b.iv, d: b.data, p: i }) : { error: 'gone', status: 404 });
        return res.error ? fromApply(res) : out(res, res.replayed ? 200 : 201, res.item, res.items, { replayed: !!res.replayed });
      }
      if (sub === 'vote' && r.length === 3 && (m === 'PUT' || m === 'DELETE')) {
        if (m === 'PUT' && !['up', 'down'].includes(b.value)) return bad('body.value', 'value 는 up 또는 down 이에요');
        const res = await mutate(env, PARTY, list => guard(list, i, party) ? applyVote(list, i, me, m === 'PUT' ? b.value : 'none') : { error: 'gone', status: 404 });
        return res.error ? fromApply(res) : out(res, 200, res.item, res.items);
      }
    }
    return E('not_found', 404, false, '알 수 없는 주소예요');
  } catch (e) {
    if (e && e.code && e.status) return E(e.code, e.status, e.code === 'upstream', e.code === 'corrupt' ? '저장된 파일을 읽을 수 없어서 멈췄어요' : '저장소 오류예요');
    return E('upstream', 502, true, '저장소에 연결하지 못했어요. 같은 workKey 로 다시 보내도 중복되지 않아요');
  }
}

// 건의사항(평문): Web3Forms 가 스팸으로 조용히 거르더라도 저장소 feedback/*.json 파일로 남겨 둬요.
// 댓글 시스템과 달리 암호화하지 않아요(운영자가 저장소에서 바로 읽을 내용이라). 누가 썼는지 구분할 값은 전혀 보내지 않아요(IP 포함).
async function feedback(req, env, h, allowed) {
  if (req.method !== 'POST') return json({ error: 'not_found' }, 404, h);
  if (!allowed) return json({ error: 'forbidden_origin' }, 403, h);
  const w = throttle(env, 'write', clientIp(req)); if (w) return json({ error: 'rate_limited', retryAfterMs: w }, 429, { ...h, 'Retry-After': String(Math.ceil(w / 1000)) });
  const len = Number(req.headers.get('Content-Length')); if (len > MAX_BODY) return json({ error: 'too_large' }, 413, h);
  let b; try { const txt = await req.text(); if (txt.length > MAX_BODY) return json({ error: 'too_large' }, 413, h); b = JSON.parse(txt); } catch (e) { return json({ error: 'bad_json' }, 400, h); }
  if (!b || typeof b !== 'object' || Array.isArray(b)) return json({ error: 'bad_body' }, 400, h);
  const ti = typeof b.ti === 'string' ? b.ti.trim() : '', cat = typeof b.cat === 'string' ? b.cat.trim() : '', ds = typeof b.ds === 'string' ? b.ds.trim() : '';
  if (!ti || ti.length > FB_TI || !cat || cat.length > FB_CAT || !ds || ds.length > FB_DS) return json({ error: 'bad_body' }, 400, h);
  const now = new Date(), stamp = now.toISOString().replace(/[:.]/g, '-'), rand = Math.random().toString(36).slice(2, 8);
  const path = 'feedback/' + stamp + '-' + rand + '.json';
  const content = JSON.stringify({ at: now.toISOString(), cat, ti, ds }, null, 2);
  const u8 = new TextEncoder().encode(content); let bin = ''; for (const x of u8) bin += String.fromCharCode(x);
  try {
    const r = await gh(env, 'PUT', '/contents/' + path, JSON.stringify({ message: 'feedback ' + stamp, content: btoa(bin) }));
    if (!r.ok) return json({ error: 'upstream' }, 502, h);
    return json({ ok: true }, 201, h);
  } catch (e) { return json({ error: 'upstream' }, 502, h); }
}


// Only the contest accepts an optional video. The R2 bucket stays private.
// Bind VIDEOS to enable. No object keys or filenames are accepted from clients.
const CLIP_MAX = 20 * 1024 * 1024;
async function clipBody(req, env, p) {
  if (!env.VIDEOS || p[1] !== 'customParty' ||
      !((req.method === 'POST' && p.length === 2) || (req.method === 'PUT' && p.length === 3 && ID.test(p[2]))))
    throw fail('bad_item', 400);
  if (contestClosed(p[1], Date.now())) throw fail('closed', 403);
  const size = Number(req.headers.get('Content-Length'));
  if (!(size > 0 && size <= CLIP_MAX + 16384)) throw fail('too_large', 413);
  if (throttle({ RATE_WRITE: 4 }, 'write', 'clip:' + clientIp(req))) throw fail('rate_limited', 429);
  let form;
  try { form = await req.formData(); } catch { throw fail('bad_item', 400); }
  const file = form.get('video'), data = form.get('data');
  if ([...form.keys()].length !== 2 || typeof data !== 'string' || data.length > MAX_BODY ||
      !file || !file.size || file.size > CLIP_MAX) throw fail('bad_item', 400);
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const mp4 = file.type === 'video/mp4' && String.fromCharCode(...head.slice(4, 8)) === 'ftyp';
  const webm = file.type === 'video/webm' && [26,69,223,163].every((v,i) => head[i] === v);
  if (!mp4 && !webm) throw fail('bad_video', 400);
  return { file, data };
}
async function writeClip(env, cid, id, file, remove, change) {
  if (cid !== 'customParty') return mutate(env, cid, change);
  let previous, key;
  const result = await mutate(env, cid, async list => {
    const old = list.find(it => it.i === id);
    previous = old?.clip;
    const out = change(list);
    if (out.error || out.replayed) return out;
    if (file) {
      if (out.item.p) return { error:'bad_item', status:400 };
      if (!key) {
        key = crypto.randomUUID();
        await env.VIDEOS.put(key, file, { httpMetadata:{ contentType:file.type } });
      }
      const now = Date.now();
      if (contestClosed(cid, now)) return { error:'closed', status:403 };
      if (old) out.item.e = now; else out.item.t = now;
      out.item.clip = key;
    } else if (remove && out.item) delete out.item.clip;
    return out;
  });
  // A timeout during a GitHub save can indicate a successful commit. Only
  // discard an object when the commit outcome is known.
  const discard = result.error || result.replayed ? key : (previous !== result.item?.clip && previous);
  if (discard && env.VIDEOS) await env.VIDEOS.delete(discard).catch(() => {});
  return result;
}
async function serveClip(req, env, p, h) {
  if (!env.VIDEOS || !ID.test(p[2]) || !/^[0-9a-f-]{36}$/.test(p[3])) return json({error:'not_found'},404,h);
  if (throttle(env,'read',clientIp(req))) return json({error:'rate_limited'},429,h);
  const { items } = await load(env, 'customParty', false);
  if (!items.some(it => it.i === p[2] && !it.g && !it.p && it.clip === p[3] && it.t < SEASON2_END))
    return json({error:'not_found'},404,h);
  const info = await env.VIDEOS.head(p[3]);
  if (!info) return json({error:'not_found'},404,h);
  const range = req.headers.get('Range'), m = range && /^bytes=(\d*)-(\d*)$/.exec(range);
  const start = !m ? 0 : m[1] ? Number(m[1]) : Math.max(0,info.size-Number(m[2]));
  const end = m && m[1] && m[2] ? Math.min(info.size-1,Number(m[2])) : info.size-1;
  if (range && (!m || start > end)) return new Response(null,{status:416,headers:{...h,'Content-Range':'bytes */'+info.size}});
  const length = end-start+1;
  const obj = req.method === 'HEAD' ? null : await env.VIDEOS.get(p[3],{range:{offset:start,length}});
  return new Response(obj?.body, { status: m ? 206 : 200, headers: {
    ...h, 'Content-Type':info.httpMetadata.contentType, 'X-Content-Type-Options':'nosniff',
    'Content-Security-Policy':"default-src 'none'; sandbox", 'Accept-Ranges':'bytes', 'Content-Length':String(length),
    ...(m ? {'Content-Range':'bytes '+start+'-'+end+'/'+info.size} : {})
  }});
}

export default {
  async fetch(req, env) {
    const { h, allowed } = cors(req, env), url = new URL(req.url), p = url.pathname.split('/').filter(Boolean);
    if (req.method === 'OPTIONS') return new Response(null, { status: allowed ? 204 : 403, headers: h });
    if (req.method === 'GET' && (p[0] === 'meta' || (p[0] === 'api' && p[1] === 'v1' && p[2] === 'meta')) && p.length === (p[0] === 'meta' ? 1 : 3)) return json(metaInfo(env), 200, h); // GitHub 를 부르지 않는 읽기 전용 확인용
    if (p[0] === 'feedback' && p.length === 1) return feedback(req, env, h, allowed);
    if (p[0] === 'api' && p[1] === 'v1') return v1(req, env, p, h, allowed);
    if (p[0] !== 'c' || !p[1] || !CID.test(p[1]) || (env.BOARD_PATTERN && !new RegExp(env.BOARD_PATTERN).test(p[1]))) return json({ error: 'not_found' }, 404, h);
    const cid = p[1];
    try {
      if (cid === 'customParty' && p.length === 4 && ['GET','HEAD'].includes(req.method)) return await serveClip(req,env,p,h);
      if (req.method === 'GET' && p.length === 2) {
        const w = throttle(env, 'read', clientIp(req)); if (w) return json({ error: 'rate_limited', retryAfterMs: w }, 429, { ...h, 'Retry-After': String(Math.ceil(w / 1000)) });
        const f = await load(env, cid, false);
        return json({ items: f.items.filter(x => x && x.k === cid).map(clean) }, 200, h);
      }
      if (!allowed) return json({ error: 'forbidden_origin' }, 403, h); // 쓰기는 허용된 사이트에서만
      const clip = /^multipart\/form-data;/i.test(req.headers.get('Content-Type') || '') ? await clipBody(req,env,p) : null;
      const len = Number(req.headers.get('Content-Length')); if (!clip && len > MAX_BODY) return json({ error: 'too_large' }, 413, h);
      let b; try { const txt = clip ? clip.data : await req.text(); if (txt.length > MAX_BODY) return json({ error: 'too_large' }, 413, h); b = JSON.parse(txt); } catch (e) { return json({ error: 'bad_json' }, 400, h); }
      if (!b || typeof b !== 'object' || Array.isArray(b) || typeof b.k !== 'string' || !KEY.test(b.k)) return json({ error: 'bad_key' }, 400, h);
      const u = await pub(b.k);
      let adm = false; // 관리자 삭제 요청(DELETE + adm 표식). 표식이 틀렸거나 서버에 관리자 설정이 없으면 거절 — 작성자 삭제로 바꿔 처리하지 않아요
      if (b.adm !== undefined) {
        if (req.method !== 'DELETE' || p.length !== 3) return json({ error: 'bad_item' }, 400, h);
        if (!ADM.test(String(env.ADMIN_HASH || '').toLowerCase())) return json({ error: 'admin_off' }, 403, h);
        adm = await isAdmin(env, b.adm); if (!adm) return json({ error: 'not_admin' }, 403, h);
      }
      { const w = throttle(env, 'write', u); if (w) return json({ error: 'rate_limited', retryAfterMs: w }, 429, { ...h, 'Retry-After': String(Math.ceil(w / 1000)) }); }
      if (req.method === 'POST' && p.length === 2) {
        const it = b.item;
        if (!it || typeof it !== 'object' || Array.isArray(it) || !str(it.i, ID) || !str(it.v, IV) || typeof it.d !== 'string' || it.d.length < 24 || it.d.length > 4000 || !B64.test(it.d)) return json({ error: 'bad_item' }, 400, h);
        if (it.p !== undefined && !str(it.p, ID)) return json({ error: 'bad_item' }, 400, h);
        const pm = cid === PARTY && !it.p && it.pm !== undefined ? checkMeta(it.pm) : null; // 파티 글의 슬롯 정보(선택). 잘못됐으면 글은 저장하되 검색 정보만 뺌
        if (clip && it.p) return json({error:'bad_item'},400,h);
        const r = await writeClip(env, cid, it.i, clip?.file, false, list => applyAdd(list, cid, Date.now(), u, it, pm));
        return r.error ? json({ error: r.error }, r.status, h) : json({ items: r.items.map(clean) }, 200, h);
      }
      if ((req.method === 'PUT' || req.method === 'DELETE') && p.length === 3 && ID.test(p[2])) {
        const id = p[2];
        if (req.method === 'PUT' && (!str(b.v, IV) || typeof b.d !== 'string' || b.d.length < 24 || b.d.length > 4000 || !B64.test(b.d))) return json({ error: 'bad_item' }, 400, h);
        if (req.method === 'PUT' && b.rev !== undefined && !(Number.isInteger(b.rev) && b.rev >= 1)) return json({ error: 'bad_item' }, 400, h);
        const r = await writeClip(env, cid, id, clip?.file, b.removeClip === true, list => req.method === 'DELETE' ? applyDelete(list, cid, id, u, adm) : applyEdit(list, cid, id, u, b.v, b.d, b.rev, cid === PARTY && b.pm !== undefined ? checkMeta(b.pm) : null));
        return r.error ? json(r.currentRev ? { error: r.error, currentRev: r.currentRev } : { error: r.error }, r.status, h) : json({ items: r.items.map(clean) }, 200, h);
      }
      if (req.method === 'POST' && p.length === 4 && p[3] === 'vote' && ID.test(p[2])) { // 좋아요·싫어요: v = 'up' | 'down' | 'none'
        if (!['up', 'down', 'none'].includes(b.v)) return json({ error: 'bad_item' }, 400, h);
        const r = await mutate(env, cid, list => applyVote(list, p[2], u, b.v));
        return r.error ? json({ error: r.error }, r.status, h) : json({ items: r.items.map(clean) }, 200, h);
      }
      return json({ error: 'not_found' }, 404, h);
    } catch (e) {
      if (e && e.code && e.status) return json({ error: e.code }, e.status, h); // corrupt(503) · full(507) · too_big/upstream(502)
      return json({ error: 'upstream' }, 502, h); // 시간 초과·네트워크 오류 등. 저장 여부를 모를 수 있으니 같은 작업 ID 로 다시 보내도 중복되지 않음
    }
  }
};
