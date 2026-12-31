// 신년 카운트다운(features/newyear/newyear.js): 해마다 저절로 나오고 1월 1일이 지나면 숨는지 확인해요.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const src = readFileSync(new URL('../../apps/web/src/features/newyear/newyear.js', import.meta.url), 'utf8');
const c = { document: { addEventListener() {} }, bnWall: () => 0, $: () => null, clearTimeout() {}, setTimeout: () => 0 };
vm.createContext(c); vm.runInContext(src, c);
const at = s => { const r = c.nyState(Date.parse(s + 'Z')); return r && JSON.parse(JSON.stringify(r)); };   // 한국 시계에 적힌 시각

test('12월 25일 0시부터 1월 1일까지만 나온다(매년)', () => {
  for (const y of [2026, 2027, 2028, 2035]) {
    assert.equal(at(y + '-12-24T23:59:59'), null); assert.equal(at(y + '-12-25T00:00:00').k, 'cd'); assert.equal(at(y + '-12-31T23:59:59').y, y + 1);
    assert.deepEqual(at((y + 1) + '-01-01T00:00:00'), { k: 'hi', y: y + 1 }); assert.deepEqual(at((y + 1) + '-01-01T23:59:59'), { k: 'hi', y: y + 1 });
    assert.equal(at((y + 1) + '-01-02T00:00:00'), null, '1월 1일이 지나면 숨김'); assert.equal(at((y + 1) + '-07-01T12:00:00'), null);
  }
});
test('남은 시간: 마지막 1초까지 맞고 0초에 바로 새해 인사', () => {
  assert.deepEqual(at('2026-12-31T22:38:10'), { k: 'cd', y: 2027, d: 0, h: 1, m: 21, s: 50 });
  assert.deepEqual(at('2026-12-31T23:59:59.005'), { k: 'cd', y: 2027, d: 0, h: 0, m: 0, s: 1 });
  assert.deepEqual(at('2026-12-29T00:00:00'), { k: 'cd', y: 2027, d: 3, h: 0, m: 0, s: 0 });
});
test('화면: 하루가 안 남으면 「일」 칸을 빼고, 연도는 저절로 바뀐다', () => {
  assert.match(c.nyHtml({ k: 'cd', y: 2028, d: 2 }), /2028년 새해까지.*data-ny="d"/); assert.ok(!c.nyHtml({ k: 'cd', y: 2028, d: 0 }).includes('data-ny="d"'));
  assert.match(c.nyHtml({ k: 'hi', y: 2028 }), /2028년 새해 복 많이 받으세요!/);
});
