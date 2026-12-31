// 상단 메뉴 · 전체 메뉴 시트의 짜임새: 상단 바는 6개 바로가기, 둥근 버튼의 시트는 최상위 8개, 하위 화면은 선택 화면에서 닿아요.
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

test('상단 메뉴: 디자인 시스템 Header 그대로 6개 바로가기(파티 편성·유틸리티는 드롭다운이 아니라 각각 선택 화면으로 이동)', () => {
  const nav = header.slice(header.indexOf('<nav'), header.indexOf('</nav>'));
  assert.deepEqual(hrefs(nav), ['#홈', '#파티-편성', '#버전-캘린더-일정', '#갤러리', '#유틸리티', '#업데이트']);
  assert.ok(!/has-menu|sitemap-menu/.test(header), '예전 드롭다운·사이트맵은 전체 메뉴 시트로 바뀌었어요');
});

test('전체 메뉴 시트: 최상위 화면 8개가 한 번씩 나오고, 하위 화면은 각 선택 화면(파티 편성·유틸리티·대회)에서 모두 닿아요', () => {
  const sh = header.slice(header.indexOf('class="nt-sheet"'));
  assert.deepEqual(hrefs(sh), ['#홈', '#파티-편성', '#버전-캘린더-일정', '#갤러리', '#유틸리티', '#업데이트', '#공지', '#대회']);
  assert.match(header, /id="nav-open"[^>]*aria-controls="nt-sheet"/, '둥근 버튼이 시트를 열어요');
  // 하위 화면 링크는 선택 화면(main.html)에 있어요
  for (const h of ['#파티-구성', '#궤도-너머', '#과거의-잔상', '#NAPS', '#연주', '#핑크퍼스', '#체크리스트', '#Playlist', '#나만의-조합']) assert.ok(main.includes('href="' + h + '"'), h + ' 가 선택 화면에 없음');
  // 화면 틀(main.html)에 있는 화면 목록(캐릭터 상세는 목록에서 고르는 화면이라 제외)
  const views = [...main.matchAll(/id="([A-Za-z]+)-view"/g)].map(m => m[1]).filter(v => v !== 'detail').sort();
  assert.deepEqual(views, ['calendar', 'checklist', 'customParty', 'gallery', 'illusion', 'karma', 'list', 'naps', 'notice', 'party', 'partyhub', 'pcontest', 'pinkpus', 'play', 'playlist', 'updates', 'utilhub']);
});
