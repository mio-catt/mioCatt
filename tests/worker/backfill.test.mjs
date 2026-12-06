// 예전 파티 글 슬롯 정보 채우기 도구 + 구형 요청이 슬롯 정보(pm)를 같이 보내는 경우의 검증. 실행: node --test tests/worker/backfill.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { mkdtempSync, writeFileSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import worker from '../../apps/worker/src/worker.js';
import { backfill, metaFrom, openItem } from '../../tools/migrate/backfill_party_meta.mjs';

// 화면(core.js 의 cmKey·cmSeal)과 같은 방식으로 암호화해서 '예전 글'을 만든다
const enc = new TextEncoder();
const k0 = await webcrypto.subtle.importKey('raw', enc.encode('nte-directory-archive/comments/v1'), 'PBKDF2', false, ['deriveKey']);
const key = await webcrypto.subtle.deriveKey({ name: 'PBKDF2', salt: enc.encode('nte-archive-comment-salt'), iterations: 120000, hash: 'SHA-256' }, k0, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
async function seal(text, id, cid) {
  const iv = webcrypto.getRandomValues(new Uint8Array(12));
  const ct = await webcrypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(cid + '|' + id) }, key, enc.encode(text));
  return { v: Buffer.from(iv).toString('base64'), d: Buffer.from(ct).toString('base64') };
}
const post = (ti, m) => JSON.stringify({ v: 1, ti, ds: '설명', m });
const old = async (i, text, over = {}) => ({ i, k: 'party', t: 1000, u: 'u'.repeat(24), ...(await seal(text, i, 'party')), ...over });

test('암호문 → 평문 → 슬롯 정보. 화면과 같은 규칙(잘못된 후보는 버리고, 하나도 없으면 실패)', async () => {
  const it = await old('a1', post('A팀', [{ r: '딜러', o: [['p18', 1], ['p11', 0]] }]));
  assert.equal(await openItem(it), post('A팀', [{ r: '딜러', o: [['p18', 1], ['p11', 0]] }]));
  assert.deepEqual(metaFrom(await openItem(it)), { ti: 'A팀', m: [{ r: '딜러', o: [['p18', 1], ['p11', 0]] }] });
  assert.deepEqual(metaFrom(post('x', [{ o: [['p1', 1], ['p2', 9], ['', 1], [3, 1]] }])).m[0].o, [['p1', 1]]);
  assert.equal(metaFrom(post('x', [{ o: [['p2', 9]] }])), null);
  assert.equal(metaFrom(post('   ', [{ o: [['p1', 1]] }])), null);
  assert.equal(metaFrom('not json'), null);
  assert.equal(metaFrom(JSON.stringify({ v: 2, ti: 'x', m: [] })), null);
  assert.equal(metaFrom(post('가'.repeat(50), [{ o: [['p1', 1.9]] }])).ti.length, 40);
  assert.equal(metaFrom(post('x', [{ o: [['p1', 1.9]] }])).m[0].o[0][1], 1);
});

test('채우기: 대상만 채우고 나머지는 그대로, 두 번 돌려도 같다, 실패는 개수만 센다', async () => {
  const good = await old('g1', post('좋은', [{ o: [['p18', 0]] }]));
  const reply = await old('r1', 'ok', { p: 'g1' });
  const tomb = { i: 't1', k: 'party', t: 1, v: '', d: '', u: 'u'.repeat(24), g: 1 };
  const has = { ...(await old('h1', post('이미', [{ o: [['p2', 0]] }]))), pm: { ti: '이미', m: [{ r: '', o: [['p2', 0]] }] } };
  const broken = { ...(await old('b1', post('깨짐', [{ o: [['p1', 0]] }]))), d: 'AAAA' + 'A'.repeat(40) };
  const wrongBoard = await old('w1', post('x', [{ o: [['p1', 0]] }]), { k: 'p18' });
  const input = [good, reply, tomb, has, broken, wrongBoard];
  const r1 = await backfill(input);
  assert.deepEqual(r1.stats, { filled: 1, already: 1, skipped: 3, failed: 1 });
  assert.deepEqual(r1.items[0].pm, { ti: '좋은', m: [{ r: '', o: [['p18', 0]] }] });
  assert.deepEqual(r1.items.slice(1), input.slice(1), '대상이 아닌 글은 한 글자도 바뀌지 않음'); assert.equal(good.pm, undefined, '입력은 바뀌지 않음');
  const r2 = await backfill(r1.items); assert.deepEqual(r2.stats, { filled: 0, already: 2, skipped: 3, failed: 1 }); assert.deepEqual(r2.items, r1.items);
});

test('명령줄: 미리보기는 파일을 바꾸지 않고, --write 는 교체하며 임시 파일을 남기지 않는다. 이상한 파일은 그대로 둔다', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bf-')), f = join(dir, 'party.json'), tool = new URL('../../tools/migrate/backfill_party_meta.mjs', import.meta.url).pathname;
  const doc = { items: [await old('c1', post('CLI', [{ o: [['p3', 2]] }]))] }; writeFileSync(f, JSON.stringify(doc));
  const before = readFileSync(f, 'utf8');
  assert.match(execFileSync('node', [tool, f], { encoding: 'utf8' }), /채움 1/); assert.equal(readFileSync(f, 'utf8'), before);
  assert.match(execFileSync('node', [tool, f, '--write'], { encoding: 'utf8' }), /반영했어요/);
  assert.equal(JSON.parse(readFileSync(f, 'utf8')).items[0].pm.ti, 'CLI'); assert.deepEqual(readdirSync(dir), ['party.json']);
  assert.match(execFileSync('node', [tool, f, '--write'], { encoding: 'utf8' }), /바꿀 내용이 없어요/);
  const bad = join(dir, 'bad.json'); writeFileSync(bad, '{"items": 5}');
  assert.throws(() => execFileSync('node', [tool, bad, '--write'], { stdio: 'pipe' })); assert.equal(readFileSync(bad, 'utf8'), '{"items": 5}');
});

// ── 구형 요청이 pm 을 같이 보낼 때(새 화면) ──
const ORIGIN = 'https://site.example', env = { GITHUB_TOKEN: 'T', REPO: 'o/r', ALLOWED_ORIGINS: ORIGIN };
function mockGitHub() {
  const files = {}; let n = 0;
  globalThis.fetch = async (url, init = {}) => {
    const path = String(url).split('/contents/')[1], m = init.method || 'GET';
    if (m === 'GET') { const f = files[path]; return f ? new Response(JSON.stringify({ sha: f.sha, content: f.content, size: f.content.length })) : new Response('{}', { status: 404 }); }
    const b = JSON.parse(init.body); files[path] = { sha: 's' + (++n), content: b.content }; return new Response(JSON.stringify({ content: { sha: files[path].sha } }));
  };
  return files;
}
const legacy = (m, path, body) => worker.fetch(new Request('http://w' + path, { method: m, headers: { Origin: ORIGIN, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }), env);
const v1get = path => worker.fetch(new Request('http://w/api/v1' + path, { headers: { Origin: ORIGIN } }), env).then(r => r.json());
const K = 'a'.repeat(32), IV = 'AAAAAAAAAAAAAAAA', D = 'A'.repeat(32), D2 = 'B'.repeat(32);
const PM = { ti: '새 화면', m: [{ r: '딜러', o: [['p18', 1]] }] };

test('새 화면(구형 경로 + pm): 파티 글은 검색되고, 잘못된 pm 은 글만 저장하며, 다른 게시판의 pm 은 무시된다', async () => {
  mockGitHub();
  assert.equal((await legacy('POST', '/c/party', { k: K, item: { i: 'n1', v: IV, d: D, pm: PM } })).status, 200);
  assert.deepEqual((await v1get('/parties?char=p18')).items.map(x => x.workKey), ['n1']);
  assert.equal((await legacy('POST', '/c/party', { k: 'b'.repeat(32), item: { i: 'n2', v: IV, d: D, pm: { ti: 'x', m: 'bad' } } })).status, 200);
  const all = await v1get('/parties'); assert.equal(all.items.length, 2); assert.equal(all.items.find(x => x.workKey === 'n2').meta, null);
  assert.equal((await legacy('POST', '/c/p18', { k: K, item: { i: 'c1', v: IV, d: D, pm: PM } })).status, 200);
  assert.equal(((await v1get('/characters/p18/comments')).items[0]).meta, undefined, '캐릭터 댓글에는 슬롯 정보가 붙지 않음');
  // 답글에는 pm 이 붙지 않는다
  assert.equal((await legacy('POST', '/c/party', { k: 'c'.repeat(32), item: { i: 'rp', v: IV, d: D, p: 'n1', pm: PM } })).status, 200);
  assert.equal((await v1get('/parties/party.n1/comments')).items[0].meta, undefined);
});

test('새 화면의 파티 수정: pm 을 같이 보내면 검색 정보가 바뀌고, 안 보내면 검색에서 빠진다', async () => {
  mockGitHub();
  await legacy('POST', '/c/party', { k: K, item: { i: 'e1', v: IV, d: D, pm: PM } });
  assert.equal((await legacy('PUT', '/c/party/e1', { k: K, v: IV, d: D2, pm: { ti: '수정', m: [{ r: '', o: [['p2', 0]] }] } })).status, 200);
  assert.equal((await v1get('/parties?char=p18')).items.length, 0); assert.equal((await v1get('/parties?char=p2')).items.length, 1);
  await legacy('PUT', '/c/party/e1', { k: K, v: IV, d: D });
  assert.equal((await v1get('/parties?char=p2')).items.length, 0);
});

test('채우기 도구가 만든 pm 은 Worker 의 검사를 그대로 통과한다(두 기준이 어긋나지 않음)', async () => {
  mockGitHub();
  const pm = metaFrom(post('가'.repeat(60), [{ r: '긴역할이름입니다만줄여짐', o: [['p18', 1.7], ['p-x_1', 6]] }, { o: [['p2', 0]] }]));
  assert.ok(pm); assert.equal((await legacy('POST', '/c/party', { k: K, item: { i: 'x1', v: IV, d: D, pm } })).status, 200);
  const j = await v1get('/parties?char=p18,p2'); assert.equal(j.items.length, 1); assert.deepEqual(j.items[0].meta, pm);
});
