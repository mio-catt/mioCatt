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

test('첫 픽업에만 해당 버전의 코스튬과 기본 의상을 보여 주고 복각에는 안내 문구도 생략한다', () => {
  const ctx = { window: {} };
  vm.runInNewContext(read('content/updates/versions.js'), ctx);
  const characters = Object.values(JSON.parse(read('character-site/data/characters.json', 'utf8')));
  const normalize = title => title.replace(/^「(.*)」$/, '$1').replaceAll(' ', '');
  for (const x of rows) {
    const html = c.calGuide(x);
    const shown = [...html.matchAll(/class="sc-outfit">([^<]+)</g)].map(m => normalize(m[1]));
    if (x.t !== 'c') {
      assert.equal(shown.length, 0, x.n);
      continue;
    }
    const character = characters.find(ch => ch.name === x.who);
    if (character.version !== x.v) {
      assert.doesNotMatch(html, /sc-costumes|sc-outfit|코스튬 정보를 확인 중/, x.n);
      assert.match(html, /픽업 기간/);
      assert.ok(html.includes(c.CAL_GUIDE_INFO[x.v][x.n].fields['한정 캐릭터']));
      continue;
    }
    const skins = character.skins || [];
    const titles = skins.filter(s => s.acquire === '기본').map(s => s.title);
    for (const update of ctx.window.NTE_UPDATES) {
      if (update.v !== x.v) continue;
      const table = update.blocks.find(b => b.h === '신규 캐릭터 코스튬')?.t;
      for (const [name, list] of table?.rows || []) {
        if (name === x.who) titles.push(...list.split(' · '));
      }
    }
    assert.deepEqual(shown.sort(), titles.map(normalize).sort(), x.n + ' ' + x.v);
    assert.equal(new Set(shown).size, shown.length);
    if (shown.length) assert.ok(html.includes('코스튬 · ' + shown.length + '벌'));
    else assert.match(html, /코스튬 정보를 확인 중/);
  }
  const nisha = guide('1.6', '다양체 이론 (니샤)');
  assert.match(nisha, /순백의 미로.*인연 Lv.10.*유연한 사고.*보드 특전.*산자락의 달빛.*쇼핑몰.*물속 몽상.*눈이 그친 밤/);
  assert.equal(nisha.split('산자락의 달빛').length, 2);
});

test('일정마다 상세 안내가 있으며 공식 X 원문과 검색 링크가 구분된다', () => {
  for (const row of rows) {
    const html = c.calGuide(row);
    assert.doesNotMatch(html, /undefined|참여 방법과 보상은 공식 X에서/, row.n);
    assert.match(html, /class="sc-guide"/);
    assert.doesNotMatch(html, /·\s*복각<\/dd>/, row.n);
    assert.match(html, /<dl class="sc-facts">/);
    const info = c.CAL_GUIDE_INFO[row.v][row.n];
    assert.ok(Object.keys(info.fields).length > 0, row.n);
    assert.ok(html.includes(row.s.replaceAll('-', '.')), row.n);
    assert.ok(html.includes(row.e.replaceAll('-', '.')), row.n);
    if (info.intro) {
      assert.ok(info.post || info.news);
      assert.ok(html.includes(info.intro));
      assert.doesNotMatch(info.intro, /https?:|#이환|다운로드|&lt;|&gt;|▸/);
    } else {
      assert.match(html, /일정 요약/);
    }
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

test('마음의 고리는 원문과 한국 시간, 보상, 오픈 조건을 한 번씩 표시한다', () => {
  const html = guide('1.5', '마음의 고리');
  assert.match(html, /궤도 너머 「마음의 고리」 특별 노선이 곧 시작됩니다\.\n\n승객 여러분/);
  assert.match(html, /그럼 편안한 여행 되세요\./);
  assert.match(html, /2026\.12\.17 06:00.*2026\.12\.31 05:59.*KST/);
  assert.match(html, /이벤트 보상.*폰즈, 환석, 운행 기록.*오픈 조건.*에이본 골동품 가게/);
  assert.equal(html.split('2026.12.17').length, 2);
  assert.ok(html.includes('2133079689828655174'));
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
