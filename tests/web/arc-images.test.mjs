import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import vm from 'node:vm';
import { planPacks, bondFiles } from '../../tools/deploy/arc_packs.mjs';

const at = path => new URL('../../' + path, import.meta.url);
const read = path => readFileSync(at(path), 'utf8');
const items = JSON.parse(read('character-site/data/item-gallery.json'));
const chars = JSON.parse(read('character-site/data/characters.json'));

function load(fetchImpl) {
  const on = {};
  const ctx = vm.createContext({ window: {}, document: { addEventListener: (k, f) => { on[k] = f; } }, fetch: fetchImpl, encodeURIComponent, decodeURIComponent });
  vm.runInContext(read('apps/web/src/shared/arc-images.js'), ctx);
  return { ctx, on };
}
const img = src => ({ tagName: 'IMG', src, getAttribute() { return this.src; } });
const settle = () => new Promise(r => setTimeout(r, 5));

test('홈페이지 도감 자료에는 묶음 번호가 없고 그림 파일을 바로 가리킨다', () => {
  assert.ok(items.every(it => !('p' in it)));
  assert.equal(load().ctx.arcUrl({ fn: '가 나.webp' }), 'assets/archive/' + encodeURIComponent('가 나.webp'));
});

test('아티팩트 묶음은 도감 그림을 빠짐없이 한 번씩 담고 항목 번호와 맞는다', () => {
  const plan = planPacks(items, chars), all = plan.packs.flat();
  assert.equal(new Set(all).size, all.length);
  assert.deepEqual(new Set(all), new Set(items.map(it => it.fn)));
  for (const it of plan.items) assert.ok(plan.packs[it.p - 1].includes(it.fn), it.fn);
  assert.ok(plan.packs.length < 250, '한 번에 올릴 수 있는 파일 수');
  for (const fn of all) assert.ok(existsSync(at('character-site/assets/archive/' + fn)), fn);
});

test('인연 선물·보상 그림은 앞쪽 묶음에 모여서 캐릭터 한 명에 묶음 몇 개만 받는다', () => {
  const plan = planPacks(items, chars), no = new Map(plan.items.map(it => [it.fn, it.p]));
  assert.ok(bondFiles(items, chars).length > 100);
  for (const c of Object.values(chars)) {
    const packs = new Set(bondFiles(items, { c }).map(fn => no.get(fn)));
    assert.ok(packs.size <= 7, c.name + ': ' + packs.size);
  }
});

test('묶음 주소의 그림은 묶음을 한 번만 받아 진짜 그림으로 바꾼다', async () => {
  let calls = 0;
  const { ctx, on } = load(async url => { calls++; assert.equal(url, 'data/arc/3.json'); return { ok: true, json: async () => ({ '가.webp': 'QUJD', 'b.webp': 'REVG' }) }; });
  const a = img(ctx.arcUrl({ fn: '가.webp', p: 3 })), b = img(ctx.arcUrl({ fn: 'b.webp', p: 3 })), other = img('assets/x.webp');
  for (const target of [a, b, other]) on.error({ target });
  await settle();
  assert.equal(a.src, 'data:image/webp;base64,QUJD'); assert.equal(b.src, 'data:image/webp;base64,REVG');
  assert.equal(other.src, 'assets/x.webp'); assert.equal(calls, 1);
});

test('묶음을 못 받으면 그대로 두고 다음에 다시 시도한다', async () => {
  let calls = 0;
  const { ctx, on } = load(async () => (++calls === 1 ? { ok: false, status: 500 } : { ok: true, json: async () => ({ 'a.webp': 'QQ==' }) }));
  const a = img(ctx.arcUrl({ fn: 'a.webp', p: 1 })), before = a.src;
  on.error({ target: a }); await settle(); assert.equal(a.src, before);
  on.error({ target: a }); await settle(); assert.equal(a.src, 'data:image/webp;base64,QQ==');
});
