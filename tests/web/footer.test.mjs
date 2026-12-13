// 하단 제작자 표시(푸터): 조각이 빌드 목록에 있고, 홈에서는 숨겨지며, 만든 사람 표시·링크가 빠지지 않았는지 — 화면 없이 파일 내용만 확인해요.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const rd = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const manifest = JSON.parse(rd('apps/web/manifest.json'));
const footer = rd('apps/web/src/app/footer.html');

test('푸터 조각 3개가 빌드 목록에 있고, 본문(main) 바로 뒤에 들어가요', () => {
  for (const p of ['src/app/footer.css', 'src/app/footer.html', 'src/app/footer.js']) assert.ok(manifest.parts.includes(p), p);
  assert.equal(manifest.parts.indexOf('src/app/footer.html'), manifest.parts.indexOf('src/app/main.html') + 1);
});

test('푸터 내용: 만든 사람 표시 · 비공식 안내 · 바로가기 · 맨 위로 버튼', () => {
  assert.match(footer, /<footer class="site-foot" id="site-footer"/);
  assert.match(footer, /Made with[\s\S]*by <a class="sf-me"[^>]*>mioCatt<\/a>/);
  assert.match(footer, /비공식 사이트/);
  assert.match(footer, /id="sf-up"/);
  for (const h of ['#home', '#캐릭터-목록', '#버전-캘린더-일정', '#갤러리', '#파티-편성', '#유틸리티']) assert.ok(footer.includes('href="' + h + '"'), h);
  // 바깥 링크는 새 창 + noopener
  for (const m of footer.matchAll(/<a [^>]*href="https:[^>]*>/g)) assert.match(m[0], /target="_blank"[^>]*rel="noopener noreferrer"|rel="noopener noreferrer"[^>]*target="_blank"/, m[0]);
});

test('바로가기 줄은 <nav> 를 쓰지 않아요 — 상단 메뉴(모바일 서랍)용 nav 규칙이 따라붙어 화면 밖으로 밀려나요', () => {
  assert.ok(!/<nav[\s>]/.test(footer));
});

test('홈 화면에서는 푸터를 숨기고, 홈 안에는 한 줄 크레딧이 있어요', () => {
  assert.match(rd('apps/web/src/app/router-data.js'), /\$\('site-footer'\)\.hidden = home;/);
  assert.match(rd('apps/web/src/app/home.html'), /class="home-credit"[\s\S]*mioCatt/);
  assert.match(rd('apps/web/src/app/nav-menu.js'), /getElementById\('site-footer'\)/);   // 모바일 메뉴가 열려 있는 동안 푸터로 Tab 이동 금지
});

test('맨 위로 버튼: 움직임 줄이기 설정이면 바로, 아니면 부드럽게', () => {
  const calls = [];
  let click;
  const ctx = {
    document: { getElementById: id => id === 'sf-up' ? { addEventListener: (_t, fn) => { click = fn; } } : null },
    window: { matchMedia: () => ({ matches: ctx.calm }), scrollTo: o => calls.push(JSON.parse(JSON.stringify(o))) },   // vm 안에서 만든 객체는 그대로 비교하면 엄격 비교에서 걸려요
    calm: false,
  };
  vm.createContext(ctx);
  vm.runInContext(rd('apps/web/src/app/footer.js'), ctx);
  click(); assert.deepEqual(calls.pop(), { top: 0, behavior: 'smooth' });
  ctx.calm = true; click(); assert.deepEqual(calls.pop(), { top: 0, behavior: 'auto' });
});

test('빌드 결과(character-site/index.html)에 푸터가 들어 있어요', () => {
  const html = rd('character-site/index.html');
  assert.ok(html.includes('id="site-footer"'));
  assert.ok(html.includes('.site-foot'));
  assert.ok(html.includes("getElementById('sf-up')"));
});
