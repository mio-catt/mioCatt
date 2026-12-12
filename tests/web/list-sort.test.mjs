// 캐릭터 목록 정렬: 출시순(기본) / 출시 역순 — 순서 함수와 마크업·기억 방식을 확인해요.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const rd = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const LIST = rd('apps/web/src/features/characters/list.js'), HTML = rd('apps/web/src/app/main.html'), CSS = rd('apps/web/src/features/characters/filters.css');

function load(stored) {
  const listeners = {}, btns = [{ a: { 'data-rev': '0' }, p: '' }, { a: { 'data-rev': '1' }, p: '' }].map(b => ({ ...b, getAttribute(k) { return this.a[k]; }, setAttribute(k, v) { if (k === 'aria-pressed') this.p = v; } }));
  const ls = { data: stored == null ? {} : { 'nte.listRev': stored }, getItem(k) { return k in this.data ? this.data[k] : null; }, setItem(k, v) { this.data[k] = String(v); } };
  const ctx = { esc: s => String(s), EMIMG: {}, ELEMENT_ICONS: {}, isStaticMode: true, Math, Object, parseFloat, isFinite, String, localStorage: ls,
    $: id => id === 'list-sort' ? { addEventListener(t, f) { listeners[t] = f; } } : { addEventListener() {} },
    document: { addEventListener() {}, body: { classList: { contains: () => false } }, querySelectorAll: () => btns } };
  vm.createContext(ctx); vm.runInContext(LIST, ctx);
  return { ctx, ls, btns, listeners };
}
const plain = x => JSON.parse(JSON.stringify(x));

test('정렬: 출시순은 그대로, 출시 역순은 뒤집어서(원본 배열은 건드리지 않고) 보여준다', () => {
  const { ctx } = load(null), a = [{ n: 1 }, { n: 2 }, { n: 3 }];
  assert.deepEqual(plain(ctx.listOrder(a, false)), [{ n: 1 }, { n: 2 }, { n: 3 }]);
  assert.deepEqual(plain(ctx.listOrder(a, true)), [{ n: 3 }, { n: 2 }, { n: 1 }]);
  assert.deepEqual(plain(a), [{ n: 1 }, { n: 2 }, { n: 3 }], '원본은 그대로');
  assert.deepEqual(plain(ctx.listOrder([], true)), []);
});

test('정렬: 처음엔 출시순이고, 이 브라우저에 역순으로 기억해 두었으면 역순으로 시작한다(저장소를 못 써도 오류 없이 출시순)', () => {
  assert.equal(load(null).ctx.listRev, false);
  assert.equal(load('1').ctx.listRev, true);
  assert.equal(load('0').ctx.listRev, false);
  const ctx = { esc: s => s, EMIMG: {}, ELEMENT_ICONS: {}, Math, Object, parseFloat, isFinite, String, $: () => ({ addEventListener() {} }), document: { addEventListener() {}, body: { classList: { contains: () => false } } },
    get localStorage() { throw new Error('막힘'); } };
  vm.createContext(ctx); vm.runInContext(LIST, ctx); assert.equal(ctx.listRev, false);
});

test('정렬: 마크업·모양 — 목록 위(총 N명 옆)에 출시순 · 출시 역순 버튼이 있고 눌린 쪽이 aria-pressed 로 표시된다', () => {
  const m = /<div class="sort-row" id="list-sort"[^>]*>([\s\S]*?)<\/div>/.exec(HTML); assert.ok(m, '정렬 줄');
  assert.match(m[1], /data-rev="0" aria-pressed="true">출시순</); assert.match(m[1], /data-rev="1" aria-pressed="false">출시 역순</);
  assert.ok(HTML.indexOf('id="count"') < HTML.indexOf('id="list-sort"') && HTML.indexOf('id="list-sort"') < HTML.indexOf('id="grid"'));
  assert.match(LIST, /shown = listOrder\(shown, listRev\)/); assert.match(LIST, /localStorage\.setItem\('nte\.listRev'/);
  assert.match(CSS, /\.sort-row/); assert.match(CSS, /\.count-row/);
});
