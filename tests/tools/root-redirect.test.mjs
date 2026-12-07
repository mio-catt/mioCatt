// 저장소 맨 위 index.html — 현재 사이트(/character-site/)로 자동 이동하는 안내 페이지인지(OPS-03)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);

function run(search, hash) {
  const calls = [], link = { href: 'character-site/' };
  const location = { search, hash, replace: u => calls.push(u) };
  const document = { getElementById: id => (id === 'go' ? link : null) };
  const ctx = vm.createContext({ location, document });
  scripts.forEach(s => vm.runInContext(s, ctx));
  return { replaced: calls, href: link.href };
}

test('이동 대상 폴더가 실제로 있고, 안내 페이지는 레거시 파일을 읽지 않는다', () => {
  assert.ok(existsSync(new URL('../../character-site/index.html', import.meta.url)), '이동 대상 character-site/index.html');
  assert.doesNotMatch(html, /src="(?:icons|data)\.js"|href="style\.css"/, '지운 레거시 파일 참조 없음');
  assert.match(html, /<link rel="canonical" href="https:\/\/mio-catt\.github\.io\/mioCatt\/character-site\/">/);
});
test('JS 가 없으면 meta refresh 로, 있으면 location.replace 로 같은 곳으로 보낸다', () => {
  assert.match(html, /<noscript><meta http-equiv="refresh" content="0; url=character-site\/"><\/noscript>/);
  assert.deepEqual(run('', '').replaced, ['character-site/']);
});
test('뒤쪽 주소 조각(#character-p01)과 쿼리는 그대로 넘긴다', () => {
  const r = run('?v=abc', '#character-p01');
  assert.deepEqual(r.replaced, ['character-site/?v=abc#character-p01']);
  assert.equal(r.href, 'character-site/?v=abc#character-p01', '안내 버튼도 같은 곳');
});
