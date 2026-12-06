// 저장 형식 변환 전후 대조 도구(tools/migrate/storage_snapshot.mjs) 검증 — 대조가 실제로 차이를 잡는지 확인합니다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { snapshot, compare } from '../../tools/migrate/storage_snapshot.mjs';

const enc = new TextEncoder();
const key = await webcrypto.subtle.importKey('raw', enc.encode('nte-directory-archive/comments/v1'), 'PBKDF2', false, ['deriveKey'])
  .then(k => webcrypto.subtle.deriveKey({ name: 'PBKDF2', salt: enc.encode('nte-archive-comment-salt'), iterations: 120000, hash: 'SHA-256' }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt']));
const b64 = u => Buffer.from(u).toString('base64');
async function seal(text, k, i) {
  const iv = webcrypto.getRandomValues(new Uint8Array(12));
  const ct = await webcrypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(k + '|' + i) }, key, enc.encode(text));
  return { v: b64(iv), d: b64(new Uint8Array(ct)) };
}
const item = async (k, i, text, o = {}) => ({ i, k, t: 1000, u: 'a'.repeat(24), ...(await seal(text, k, i)), ...o });
const boards = async () => ({ p01: [await item('p01', 'c1', '안녕', { up: ['b'.repeat(12)] }), await item('p01', 'r1', '답', { p: 'c1', t: 2000 })], party: [await item('party', 'x1', '{"v":1}', { g: 1 })] });

test('같은 데이터는 같고, 본문·시각·작성자·삭제 여부·투표·부모·건수가 바뀌면 각각 잡힌다', async () => {
  const a = await snapshot(await boards());
  assert.equal(a.totals.items, 3); assert.equal(a.totals.replies, 1); assert.equal(a.totals.deleted, 1); assert.equal(a.totals.votesUp, 1); assert.equal(a.totals.undecryptable, 0);
  assert.deepEqual(compare(a, await snapshot(await boards())), []);
  const mut = async f => { const b = await boards(); await f(b); return compare(a, await snapshot(b)); };
  assert.match((await mut(async b => { b.p01[0] = await item('p01', 'c1', '바뀐 본문', { up: ['b'.repeat(12)] }); })).join('\n'), /hash 가 달라요/);
  assert.match((await mut(b => { b.p01[0].t = 5; })).join('\n'), /createdAt/);
  assert.match((await mut(b => { b.p01[0].u = 'c'.repeat(24); })).join('\n'), /author/);
  assert.match((await mut(b => { b.p01[0].up = []; })).join('\n'), /up 가 달라요|votesUp/);
  assert.match((await mut(b => { b.p01[1].p = null; })).join('\n'), /parent/);
  assert.match((await mut(b => { b.party[0].g = 0; })).join('\n'), /deleted/);
  assert.match((await mut(b => { b.p01.pop(); })).join('\n'), /사라짐/);
  assert.match((await mut(async b => { b.p01.push(await item('p01', 'n', '새')); })).join('\n'), /새로 생겼어요/);
});

test('복호화 못 하는 글은 해시 없이 세어서 알려 준다', async () => {
  const b = await boards(); b.p01[0].d = 'AAAA';
  const s = await snapshot(b); assert.equal(s.totals.undecryptable, 1); assert.equal(s.rows['p01.c1'].hash, null);
});
