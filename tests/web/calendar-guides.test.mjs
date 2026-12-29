import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const src = read('apps/web/src/features/calendar/calendar.js');
const c = vm.createContext({ esc: String, bnFind: () => null });
for (const file of ['calendar-events', 'calendar-descriptions']) {
  vm.runInContext(read('content/events/' + file + '.js'), c);
}
vm.runInContext(src.slice(src.indexOf('function cY('), src.indexOf('function calDetail(')), c);
const rows = c.calAll();
const guide = (ver, name) => c.calGuide(rows.find(x => x.v === ver && x.n === name));

test('일정마다 상세 안내가 있으며 공식 X 원문과 검색 링크가 구분된다', () => {
  for (const row of rows) {
    const html = c.calGuide(row);
    assert.doesNotMatch(html, /undefined|참여 방법과 보상은 공식 X에서/, row.n);
    assert.match(html, /class="sc-guide"/);
    const post = c.CAL_GUIDE_INFO[row.v]?.[row.n]?.post;
    if (post) {
      assert.match(post, /^\d{18,20}$/);
      assert.ok(html.includes('https://x.com/NTE_KO/status/' + post));
    } else {
      assert.ok(decodeURIComponent(html).includes('from:NTE_KO "'));
      assert.ok(html.includes('공식 X에서 검색'));
    }
  }
});

test('복각·예상 일정과 공지 시각을 섞지 않는다', () => {
  const first = guide('1.2', '생명선 (일로이)');
  const rerun = guide('1.6', '생명선 (일로이)');
  assert.doesNotMatch(first, /복각|2134861422987260005/);
  assert.match(rerun, /복각/);
  assert.match(rerun, /2134861422987260005/);
  assert.match(guide('1.6', '다음을 기약하며'), /12:00.*06:59/);
  assert.match(guide('1.6', '블라인드 박스 〈캠핑 여행기〉'), /15회.*2135601299576275230/);
  assert.match(guide('1.6', '활력제 충전'), /04:59.*서버 시간/);
  assert.match(guide('2.0', '2.0 후반 픽업 (도요)'), /공식 X 캐릭터 소개/);
});
