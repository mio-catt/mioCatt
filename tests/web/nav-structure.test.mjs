// 상단 메뉴 · 사이트맵의 짜임새: NAPS 는 「유틸리티」 안에 있고, 사이트맵이 모든 화면을 빠짐없이 가리켜요.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const rd = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const header = rd('apps/web/src/app/header.html'), main = rd('apps/web/src/app/main.html');
const block = (html, open) => { const i = html.indexOf(open); assert.ok(i >= 0, open + ' 없음'); const j = html.indexOf('</ul>', i); return html.slice(i, j); };
const hrefs = s => [...s.matchAll(/href="(#[^"]+)"/g)].map(m => m[1]);

test('NAPS 는 상단 메뉴 바로 밑이 아니라 유틸리티 메뉴 안(맨 위)에 있어요', () => {
  const nav = header.slice(header.indexOf('<nav'), header.indexOf('</nav>'));
  const topLevel = nav.slice(0, nav.indexOf('<div class="has-menu">'));
  assert.deepEqual(hrefs(topLevel), ['#캐릭터-목록', '#버전-캘린더-일정', '#업데이트', '#갤러리', '#파티-구성', '#공지'], '유틸리티 앞의 바로 가기');
  assert.deepEqual(hrefs(block(header, 'id="utility-menu"')), ['#NAPS', '#연주', '#핑크퍼스']);
});

test('사이트맵: 모든 화면이 한 번씩 나오고 NAPS 는 유틸리티 아래에 있어요', () => {
  const sm = block(header, 'id="sitemap-menu"');
  assert.deepEqual(hrefs(sm), ['#home', '#캐릭터-목록', '#버전-캘린더-일정', '#업데이트', '#갤러리', '#파티-구성', '#공지', '#NAPS', '#연주', '#핑크퍼스']);
  const util = sm.slice(sm.indexOf('<li>유틸리티'));
  assert.deepEqual(hrefs(util), ['#NAPS', '#연주', '#핑크퍼스']);
  // 화면 틀(main.html)에 있는 화면은 사이트맵에서 모두 닿을 수 있어요(캐릭터 상세는 목록에서 고르는 화면이라 제외)
  const views = [...main.matchAll(/id="([a-z]+)-view"/g)].map(m => m[1]).filter(v => v !== 'detail').sort();
  assert.deepEqual(views, ['calendar', 'gallery', 'list', 'naps', 'notice', 'party', 'pinkpus', 'play', 'updates']);
});
