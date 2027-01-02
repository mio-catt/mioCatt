// 일정 종료 시각(content/events/calendar-events.js 의 CALEND·CALEND_SV) 시험 — 시계를 바꿔 가며 언제 '종료'가 되는지 확인해요.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import vm from 'node:vm';

const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const cut = (s, a, b) => s.slice(s.indexOf(a), s.indexOf(b));
const kst = s => Date.parse(s.replace(' ', 'T') + ':00+09:00');
const cal = read('apps/web/src/features/calendar/calendar.js'), list = read('apps/web/src/features/characters/list.js');
const src = read('content/events/calendar-events.js') + cut(cal, 'function cY(', 'var CALVL') +
  read('apps/web/src/features/calendar/banner-today.js') + cut(read('apps/web/src/features/calendar/pickup-panel.js'), 'function pickupItems(', 'function pickupRow(') +
  cut(list, 'function curVer(', 'function cardHtml(') +
  'var store=[],BN_EVT={},BN_BG={},BN_CAL={},BN_CALH={},BN_CALS={},BN_EVP={},bnFind=()=>null,rtHash=x=>"#"+x,bnImg=x=>x||"";' + cut(read('apps/web/src/features/calendar/banner-render.js'), 'function bnEvArt(', 'function bnW(');
function at(time) {
  const c = vm.createContext({ window: {}, Date: class extends Date { static now() { return kst(time); } } });
  vm.runInContext(src, c); return c;
}
const pickups = t => Array.from(at(t).pickupItems(9), x => x.name.trim());


test('한국 시간 오전 5시에 픽업·이벤트·주간 일정이 함께 바뀐다', () => {
  for (const [kind, name] of [['c','다양체 이론 (니샤)'],['e','다음을 기약하며'],['e','활력제 충전'],['p','침묵의 고리']]) {
    assert.equal(at('2027-01-13 04:59').calEnded('2027-01-13',kind,name),false);
    assert.equal(at('2027-01-13 05:00').calEnded('2027-01-13',kind,name),true);
  }
  assert.deepEqual(pickups('2027-01-13 04:59').slice(0,2), ['니샤','일로이']);
  assert.deepEqual(pickups('2027-01-13 05:00').slice(0,2), ['앨리','잔홍']);
});

test('2.0 전후반 경계에서 홈페이지 픽업, 배너, 신규 표시가 일치한다', () => {
  for (const [time, active, gone] of [
    ['2027-02-03 04:59','앨리','니샤'],['2027-02-03 05:00','네모','앨리'],
    ['2027-02-24 04:59','네모','앨리'],['2027-02-24 05:00','도요','네모'],
    ['2027-03-17 04:59','도요','네모']
  ]) {
    const c=at(time);
    c.store=[{name:active,version:active==='앨리'?'1.6':'2.0'}];
    c.bnFind=name=>name.endsWith('('+active+')')?c.store[0]:null;
    c.charHash=ch=>'#'+ch.name;
    assert.equal(c.pickupItems(4)[0].name,active);
    assert.ok(c.bnItems().some(item=>item.href==='#'+active));
    assert.ok(!pickups(time).includes(gone));
    assert.equal(c.isNewChar(c.store[0]),true);
  }
  const end=at('2027-03-17 05:00');
  assert.equal(end.pickupItems(4).length,0);
  assert.equal(end.isNewChar({name:'도요',version:'2.0'}),false);
});

test('New!·Comeback! 표시는 앞 픽업이 끝나는 시각에 후반으로 넘어간다', () => {
  const nisha = { name: '니샤', version: '1.6' }, ally = { name: '앨리', version: '1.6' };
  let c = at('2027-01-13 04:59'); assert.equal(c.isNewChar(nisha), true); assert.equal(c.isNewChar(ally), false);
  c = at('2027-01-13 05:00'); assert.equal(c.isNewChar(nisha), false); assert.equal(c.isNewChar(ally), true);
  assert.equal(at('2026-12-23 05:00').isNewChar(nisha), true);
});

test('궤도 너머 배너는 고리가 바뀌는 시각에 다음 고리로 이어지고, 두 개가 겹치거나 비지 않는다', () => {
  const rails = t => Array.from(at(t).bnItems()).filter(x => x.evKey === '궤도 너머').map(x => x.title);
  for (const [t, name] of [
    ['2026-12-29 01:20', '마음의 고리'], ['2026-12-31 04:30', '마음의 고리'], ['2026-12-31 04:59', '마음의 고리'],
    ['2026-12-31 05:00', '침묵의 고리'], ['2027-01-14 04:59', '침묵의 고리'], ['2027-01-14 05:00', '봄의 고리'], ['2027-01-28 05:00', '임계의 고리'],
  ]) assert.deepEqual(rails(t), ['궤도 너머 - ' + name], t);
});

test('진행 중인 이벤트는 많아도 배너에서 빠지지 않는다', () => {
  for (const day of ['2026-12-29', '2027-01-02', '2027-01-08', '2027-01-15', '2027-01-26']) {
    const c = at(day + ' 12:00'), t = c.bnToday(), titles = new Set(Array.from(c.bnItems()).map(x => x.title));
    for (const v of Object.keys(c.CALD)) for (const [kind, name, st, en] of c.CALD[v].ev) {
      if (kind !== 'e' || c.bnD(st) > t || c.calEnded(en, kind, name)) continue;
      assert.ok(titles.has(name), day + ': ' + name);
    }
  }
});

test('버전 시작일은 한국 서버 기준이며, 이전 픽업과 새 픽업이 겹치지 않는다', () => {
  const c=at('2026-12-29 12:00');
  vm.runInContext(cut(cal, 'var CALVL', '  function calRender()'), c);
  for (const [i,v] of Array.from(c.CALVL).entries()) {
    const day=c.calStart(v);
    assert.equal(c.calVersion(day),v);
    if(i) assert.equal(c.calVersion(new Date(Date.parse(day)-86400000).toISOString().slice(0,10)),c.CALVL[i-1]);
  }
  assert.equal(c.calStart('1.5'),'2026-11-11');
  assert.equal(c.calStart('1.6'),'2026-12-23');
  assert.equal(c.calStart('2.0'),'2027-02-03');
  assert.ok(c.bnItems().some(b=>b.calTarget==='2027-02-03' && b.href==='#calendar'));
  assert.ok(c.bnItems().some(b=>b.calTarget==='2026-12-29' && b.evKey==='궤도 너머'));
});

test('캘린더 전용 그림(BN_CAL)과 자리(BN_CALP)는 일정에 있는 이벤트 이름과 같다', () => {
  const c = at('2026-12-29 12:00'), names = new Set(Object.entries(c.CALD).flatMap(([v, d]) => Array.from(d.ev).flatMap(x => [x[1], x[1] + '@' + v])));
  vm.runInContext(read('content/events/banner-focus.js'), c);
  const file = read('apps/web/src/shared/assets/calendar-images.js');
  const cal = Object.keys(JSON.parse(/var BN_CAL = (\{.*\});/.exec(file)[1]));
  assert.deepEqual(cal.filter(n => !names.has(n)), []);
  const face = Object.keys(JSON.parse(/var BN_CALH = (\{.*\});/.exec(file)[1]));
  assert.deepEqual(face.filter(n => !names.has(n)), []);
  const picks = new Set(Object.values(c.CALD).flatMap(d => Array.from(d.ev).filter(x => x[0] === 'c').map(x => x[1])));
  assert.ok(cal.some(n => picks.has(n)));
  assert.deepEqual(cal.filter(n => picks.has(n) && !face.includes(n)), [], '픽업 그림이 있는 캐릭터는 카드용 얼굴 그림도 있어야 해요');
  assert.deepEqual(Object.keys(c.BN_CALP).filter(n => !cal.includes(n)), []);
  assert.deepEqual([...Object.keys(c.BN_CALD)].filter(n => !cal.includes(n)), []);
});

test('아크 픽업: 특간마다 아크·주인이 있고, 도감의 전용 아크와 같으며, 주인의 픽업과 같은 기간이다', () => {
  const c = at('2026-12-29 12:00'), chars = Object.values(JSON.parse(read('character-site/data/characters.json')));
  vm.runInContext(read('content/events/banner-focus.js'), c);
  let n = 0;
  for (const [v, d] of Object.entries(c.CALD)) for (const [t, name, s, e] of d.ev) {
    if (t !== 'w') continue; n++;
    const [arc, owner] = c.CALW[name], who = chars.find(x => x.name === owner);
    assert.ok(who.arkInfo.items.some(i => i.own && i.name === arc), `${name}: ${owner} 의 전용 아크가 ${arc} 가 아니에요`);
    assert.ok((c.BN_CALB[name] || []).length === 3 && c.BN_CALB[name].every(x => /^#[0-9a-f]{6}$/.test(x)), `${name}: 카드 배경색(BN_CALB)이 없어요`);
    assert.ok(d.ev.some(x => x[0] === 'c' && x[1].endsWith(`(${owner})`) && x[2] === s && x[3] === e), `${v} ${name}: ${owner} 픽업과 기간이 달라요`);
  }
  assert.ok(n >= 21);
});

test('곧 시작하는 일정은 고른 날짜에서 15일 뒤까지만 보여 준다', () => {
  const c = at('2026-12-29 12:00'); vm.runInContext(cut(cal, 'var CALVL', '  function calRender()'), c);
  for (const [day, end] of [['2026-12-29', '2027-01-13'], ['2026-09-30', '2026-10-15'], ['2027-02-14', '2027-03-01']]) assert.equal(c.calSoonEnd(day), end, day);
  const soon = day => { const h = c.calAgenda(c.calAll(), day, day), i = h.indexOf('sc-upcoming'); return i < 0 ? [] : [...h.slice(i, h.indexOf('</aside>')).matchAll(/sc-count">([\d.]+)</g)].map(m => m[1]); };
  Object.assign(c, { BN_CAL: {}, BN_CALS: {}, BN_CALP: {}, BN_CALH: {}, BN_CALB: {}, ARKI: {}, esc: String, iconSvg: () => '', faceThumb: x => x, cardThumb: (a, b) => b });
  const list = soon('2026-12-29');
  assert.ok(list.length && list.includes('01.13') && !list.includes('01.14'), list.join());
});

test('캘린더에서 그림을 빌려 쓰는 이벤트(BN_CALS)는 일정에 있고, 빌릴 그림도 있다', () => {
  const c = at('2026-12-29 12:00'), names = new Set(Object.values(c.CALD).flatMap(d => Array.from(d.ev, x => x[1])));
  vm.runInContext(read('content/events/banner-focus.js'), c);
  const img = read('apps/web/src/shared/assets/banner-event-images.js');
  for (const [n, from] of Object.entries(c.BN_CALS)) { assert.ok(names.has(n), n); assert.ok(img.includes(`"${from}": "data:image/`), from); }
});

test('시즌 선물은 1.0 부터 모든 1.x 버전에 있고, 버전마다 그림이 다르다', () => {
  const c = at('2026-12-29 12:00'), one = (f, n) => JSON.parse(new RegExp('var ' + n + ' = (\\{.*\\});').exec(read(f))[1]);
  const cal = one('apps/web/src/shared/assets/calendar-images.js', 'BN_CAL');
  const vs = Object.keys(c.CALD).filter(v => v.startsWith('1.')), imgs = vs.map(v => cal['시즌 선물@' + v]);
  for (const v of vs) assert.ok(c.CALD[v].ev.some(x => x[1] === '시즌 선물'), v);
  assert.ok(imgs.every(Boolean)); assert.equal(new Set(imgs).size, vs.length);
});

test('캘린더 함수 이름이 겹치지 않고, 달을 넘긴 날짜가 그 날짜의 버전으로 이어진다', () => {
  const names = [...cal.matchAll(/^  function (\w+)\(/gm)].map(m => m[1]);
  assert.deepEqual(names.filter((n, i) => names.indexOf(n) !== i), [], '같은 이름의 함수가 있으면 뒤의 것이 앞의 것을 덮어써요');
  const c = at('2026-12-29 12:00'); vm.runInContext(cut(cal, 'var CALVL', '  function calRender()'), c);
  for (const [y, m, d, day, v] of [[2026, 10, 29, '2026-11-29', '1.5'], [2026, 9, 29, '2026-10-29', '1.4'], [2027, 0, 29, '2027-01-29', '1.6'], [2027, 1, 28, '2027-02-28', '2.0']]) {
    assert.equal(c.calKey(y, m, d), day); assert.equal(c.calVersion(day), v);
  }
});

// 캘린더 그림 파일 이름 = NTE_img_CalendarArt_<종류>-<일정 이름>. 이름은 일정에서 정해지는 대로만 써요(손으로 다르게 짓지 않기).
function calFileName(type, key, face) {
  const [name, ver] = key.split('@'), who = /\(([^()]+)\)$/.exec(name);
  const kind = type === 'c' ? (face ? '얼굴' : '픽업') : type === 'w' ? '아크' : '이벤트';
  const base = type === 'c' ? who[1] : name.replace(/^블라인드 박스 〈(.+)〉$/, '$1').replace(/\s*\([^()]*\)$/, '');
  return 'NTE_img_CalendarArt_' + [kind, ...(base + (ver ? ' ' + ver : '')).split(/[^0-9A-Za-z가-힣]+/).filter(Boolean)].join('-');
}
test('캘린더 그림 파일 이름이 일정 이름에서 정해진 형식과 같다(사이트와 아티팩트가 같은 이름표를 써요)', () => {
  const c = at('2026-12-29 12:00'), type = new Map(Object.values(c.CALD).flatMap(d => Array.from(d.ev).map(x => [x[1], x[0]])));
  const file = read('apps/web/src/shared/assets/calendar-images.js'), names = JSON.parse(read('apps/web/inline-names.json'));
  let n = 0;
  for (const [v, face] of [['BN_CAL', false], ['BN_CALH', true]]) {
    for (const [key, uri] of Object.entries(JSON.parse(new RegExp('var ' + v + ' = (\\{.*\\});').exec(file)[1]))) {
      const hash = createHash('sha256').update(Buffer.from(uri.split(',')[1], 'base64')).digest('hex').slice(0, 20);
      assert.equal(names[hash], calFileName(type.get(key.split('@')[0]), key, face), `${v} 「${key}」: inline-names.json 의 ${hash} 이름을 이 형식으로 적어 주세요`); n++;
    }
  }
  assert.ok(n >= 60, String(n));
  assert.match(read('tools/deploy/build.mjs'), /urlPrefix: 'data\/cal\/', names \}/, '아티팩트 캘린더 그림도 이름표를 써요');
});

test('홈 배너: 배너 전용 그림이 없으면 캘린더 그림을 쓰고, 둘 다 있으면 배너 그림을 그대로 둔다', () => {
  const c = at('2026-06-05 12:00');
  Object.assign(c, { BN_EVT: { '시즌 선물': '배너', '드보르자크 슈퍼컵': '슈퍼컵' }, BN_CAL: { '시즌 선물@1.1': '달력', '무법 레이싱': '레이싱', '버전 그림@1.2': '1.2' }, BN_CALS: { '산들바람 속 라이딩': '드보르자크 슈퍼컵' } });
  assert.equal(c.bnEvArt('시즌 선물', '1.1'), '배너'); assert.equal(c.bnEvArt('무법 레이싱', '1.1'), '레이싱');
  assert.equal(c.bnEvArt('버전 그림', '1.2'), '1.2'); assert.equal(c.bnEvArt('산들바람 속 라이딩', '1.3'), '슈퍼컵'); assert.equal(c.bnEvArt('없는 일정', '1.1'), '');
  const race = Array.from(c.bnItems()).find(x => x.title === '무법 레이싱'); assert.equal(race.evBg, '레이싱'); assert.equal(race.evKey, '무법 레이싱');
  // 캐릭터 픽업: 배너 전용 그림(BN_BG)이 먼저, 없으면 캘린더 얼굴 그림(BN_CALH)
  const who = { name: '라크리모사', version: '1.1' }; c.charHash = () => '#'; c.bnFind = n => n.endsWith('(라크리모사)') ? who : null; c.BN_CALH = { '단꿈에서 깨어날 때 (라크리모사)': '얼굴' };
  assert.equal(Array.from(c.bnItems()).find(x => x.title === '단꿈에서 깨어날 때').bg.src, '얼굴');
  c.BN_BG = { '라크리모사': { src: '전용', pos: '50% 20%' } };
  assert.equal(Array.from(c.bnItems()).find(x => x.title === '단꿈에서 깨어날 때').bg.src, '전용');
});

test('배너에 나오는 이벤트가 캘린더 그림을 쓰면 배너 초점(BN_EVP)도 적혀 있다', () => {
  const c = at('2026-12-29 12:00'); vm.runInContext(read('content/events/banner-focus.js'), c);
  const cal = Object.keys(JSON.parse(/var BN_CAL = (\{.*\});/.exec(read('apps/web/src/shared/assets/calendar-images.js'))[1]));
  const e = new Set(Object.values(c.CALD).flatMap(d => Array.from(d.ev).filter(x => x[0] === 'e').map(x => x[1])));
  assert.deepEqual(cal.map(k => k.split('@')[0]).filter(n => e.has(n) && !c.BN_EVP[n]), []);
});


test('홈 대회 배너가 한 번만 표시되고 나만의 조합 게시판으로 바로 연결된다', () => {
  const items = at('2027-01-03 12:00').bnItems();
  const contests = items.filter(x => x.contest);
  assert.equal(contests.length, 1);
  assert.equal(contests[0].href, '#customParty');
  assert.equal(items.find(x => !x.hero), contests[0]);
});
