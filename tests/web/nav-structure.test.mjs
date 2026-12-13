// 상단 메뉴 · 사이트맵의 짜임새: NAPS 는 「유틸리티」 안에, 파티 구성·침묵의 고리·과거의 잔상은 「파티 편성」 안에 있고, 사이트맵이 모든 화면을 빠짐없이 가리켜요.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const rd = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const header = rd('apps/web/src/app/header.html'), main = rd('apps/web/src/app/main.html');
// open 이 들어 있는 <ul ...> 부터, 그 <ul> 과 짝이 맞는 </ul> 까지(안에 중첩된 <ul>...</ul> 이 있어도 바깥 것만 닫힘으로 봐요)
const block = (html, open) => {
  const m = html.indexOf(open); assert.ok(m >= 0, open + ' 없음');
  const i = html.lastIndexOf('<ul', m);
  let depth = 0, j = i;
  const re = /<ul[\s>]|<\/ul>/g; re.lastIndex = i;
  for (let x; (x = re.exec(html));) { depth += x[0][1] === '/' ? -1 : 1; if (depth === 0) { j = x.index + x[0].length; break; } }
  return html.slice(i, j);
};
const hrefs = s => [...s.matchAll(/href="(#[^"]+)"/g)].map(m => m[1]);

test('파티 편성·NAPS 는 상단 메뉴 바로 밑이 아니라 각각의 드롭다운 메뉴 안에 있어요', () => {
  const nav = header.slice(header.indexOf('<nav'), header.indexOf('</nav>'));
  const topLevel = nav.replace(/<div class="has-menu">[\s\S]*?<\/div>/g, '');
  assert.deepEqual(hrefs(topLevel), ['#캐릭터-목록', '#버전-캘린더-일정', '#업데이트', '#갤러리', '#공지'], '드롭다운을 뺀 바로 가기');
  assert.deepEqual(hrefs(block(header, 'id="partyhub-menu"')), ['#파티-구성', '#궤도너머-침묵의고리', '#과거의-잔상']);
  assert.deepEqual(hrefs(block(header, 'id="utility-menu"')), ['#NAPS', '#연주', '#핑크퍼스']);
});

test('사이트맵: 모든 화면이 한 번씩 나오고 NAPS 는 유틸리티 아래, 파티 구성·침묵의 고리·과거의 잔상은 파티 편성 아래에 있어요', () => {
  const sm = block(header, 'id="sitemap-menu"');
  assert.deepEqual(hrefs(sm), ['#home', '#캐릭터-목록', '#버전-캘린더-일정', '#업데이트', '#갤러리', '#파티-편성', '#파티-구성', '#궤도너머-침묵의고리', '#과거의-잔상', '#공지', '#NAPS', '#연주', '#핑크퍼스']);
  const util = sm.slice(sm.indexOf('<li>유틸리티'));
  assert.deepEqual(hrefs(util), ['#NAPS', '#연주', '#핑크퍼스']);
  const partyhub = sm.slice(sm.indexOf('<li><a href="#파티-편성"'), sm.indexOf('<li><a href="#공지"'));
  assert.deepEqual(hrefs(partyhub), ['#파티-편성', '#파티-구성', '#궤도너머-침묵의고리', '#과거의-잔상']);
  // 화면 틀(main.html)에 있는 화면은 사이트맵에서 모두 닿을 수 있어요(캐릭터 상세는 목록에서 고르는 화면이라 제외)
  const views = [...main.matchAll(/id="([a-z]+)-view"/g)].map(m => m[1]).filter(v => v !== 'detail').sort();
  assert.deepEqual(views, ['calendar', 'gallery', 'gori', 'jansang', 'list', 'naps', 'notice', 'party', 'partyhub', 'pinkpus', 'play', 'updates']);
});
