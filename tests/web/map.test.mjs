// NAPS 지도(#NAPS): 보기 계산(이동·확대 한계·마우스 아래 자리 유지·좌표 변환), 핀 자료 걸러내기·필터, 그림 주소 검사, 자료 파일 모양, 화면과의 연결.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const rd = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const CONTENT = rd('content/map/map.js'), JS = rd('apps/web/src/features/map/map.js'), ART = rd('apps/web/src/shared/assets/map-art.js');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function load(map, art) {
  const win = {}, ctx = { window: win, esc, document: { getElementById: () => null, addEventListener() {} }, Date, Math, Object, Array, String, RegExp, isFinite, parseInt, setTimeout, clearTimeout };
  vm.createContext(ctx); vm.runInContext(CONTENT, ctx);
  if (map) win.NTE_MAP = map;
  vm.runInContext('var NM_ART = ' + JSON.stringify(art || {}) + ';', ctx);
  vm.runInContext(JS, ctx);
  return { win, T: win.NM_TEST };
}
const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) <= e, a + ' ≈ ' + b);

test('보기 계산: 전체 보기 배율 · 한계 · 가운데 맞추기 · 그림 밖으로 안 끌려요', () => {
  const { T } = load();
  near(T.fitScale(800, 600, 3200, 2000), 0.25); near(T.fitScale(800, 600, 1000, 3000), 0.2); assert.equal(T.fitScale(0, 600, 3200, 2000), 1, '무대 크기를 모를 땐 1');
  const lim = T.limits(800, 600, 3200, 2000); near(lim.min, 0.25); near(lim.max, 4, 1e-9);   // 전체의 4배(1.0)와 원본의 4배(4) 중 큰 쪽
  near(T.limits(800, 600, 1000, 500).max, 4, 1e-9); near(T.limits(800, 600, 400, 300).max, 8, 1e-9); assert.ok(T.limits(800, 600, 100, 100).max >= 24, '작은 그림은 전체의 4배(여기선 원본의 24배)까지');
  const f = T.fitView(800, 600, 3200, 2000);   // 가로가 꽉 차고 세로는 가운데(남는 100px 의 절반)
  near(f.s, 0.25); near(f.x, 0); near(f.y, 50);
  const big = T.clampView({ s: 1, x: 500, y: 500 }, 800, 600, 3200, 2000);   // 확대한 상태: 그림 왼쪽 위 모서리가 무대 안으로 들어오지 않아요
  near(big.x, 0); near(big.y, 0);
  const far = T.clampView({ s: 1, x: -99999, y: -99999 }, 800, 600, 3200, 2000);   // 오른쪽 아래 끝도 마찬가지
  near(far.x, 800 - 3200); near(far.y, 600 - 2000);
  const s = T.clampView({ s: 99, x: 0, y: 0 }, 800, 600, 3200, 2000), n = T.clampView({ s: 0.001, x: 0, y: 0 }, 800, 600, 3200, 2000);
  near(s.s, lim.max); near(n.s, lim.min);
});

test('확대: 마우스(손가락) 아래 그림 자리가 그대로 · 한계에서 멈춤', () => {
  const { T } = load(), W = 800, H = 600, iw = 3200, ih = 2000;
  let v = T.fitView(W, H, iw, ih);
  const pt = (v, px, py) => T.toPct(v, px, py, iw, ih);
  for (const [px, py] of [[400, 300], [120, 80], [700, 500]]) {
    const b = pt(v, px, py), z = T.zoomAt(v, v.s * 3, px, py, W, H, iw, ih), a = pt(z, px, py);
    assert.ok(Math.abs(a.x - b.x) < 0.02 && Math.abs(a.y - b.y) < 0.02, px + ',' + py + ' → ' + JSON.stringify(b) + ' / ' + JSON.stringify(a));
  }
  v = T.zoomAt(v, v.s * 1000, 400, 300, W, H, iw, ih); near(v.s, 4);
  v = T.zoomAt(v, 0.0001, 400, 300, W, H, iw, ih); near(v.s, 0.25);
});

test('좌표 변환(관리자 「좌표 찍기」): 화면 점 → 그림 위 퍼센트', () => {
  const { T } = load(), iw = 3200, ih = 2000, v = { s: 0.5, x: -100, y: -50 };
  const p = T.toPct(v, -100 + 0.5 * iw * 0.4, -50 + 0.5 * ih * 0.6, iw, ih); near(p.x, 40, 0.01); near(p.y, 60, 0.01);
  assert.deepEqual(JSON.parse(JSON.stringify(T.toPct(v, -5000, 5000, iw, ih))), { x: 0, y: 100 }, '그림 밖은 0~100 으로 눌러 담아요');
  assert.equal(T.toPct({ s: 0, x: 0, y: 0 }, 10, 10, iw, ih).x, 0);
  assert.equal(T.snippet({ x: 40, y: 60.5 }), "{ id: '', x: 40, y: 60.5, c: '', n: '', d: '' }", '자료 파일에 붙여 넣을 모양');
});

test('핀으로 이동: 핀이 무대 가운데에 오고, 멀리서 보고 있었다면 전체의 3배로 확대', () => {
  const { T } = load(), W = 800, H = 600, iw = 3200, ih = 2000, v0 = T.fitView(W, H, iw, ih);
  const v = T.focusView(v0, { x: 30, y: 40 }, W, H, iw, ih); near(v.s, v0.s * 3);
  near(v.x + v.s * iw * 0.3, W / 2, 1e-6); near(v.y + v.s * ih * 0.4, H / 2, 1e-6);
  const edge = T.focusView(v0, { x: 2, y: 98 }, W, H, iw, ih); assert.ok(edge.x <= 0 && edge.y <= 0 && edge.x >= W - iw * edge.s && edge.y >= H - ih * edge.s, '가장자리 핀은 그림 밖 빈 칸이 안 보이게');
  const z = T.focusView({ s: 1.5, x: 0, y: 0 }, { x: 50, y: 50 }, W, H, iw, ih); near(z.s, 1.5, 1e-9);   // 이미 크게 보고 있으면 배율은 그대로
});

test('핀 자료: 좌표가 0~100 밖이거나 이름이 없거나 id 가 겹치면 버리고, id 가 없으면 번호를 붙여요', () => {
  const { T } = load();
  const pins = T.pinsOf({ pins: [{ id: 'a', x: 10, y: 20, n: '가' }, { id: 'a', x: 1, y: 1, n: '중복' }, { x: 5, y: 5, n: '번호' }, { id: 'b', x: 101, y: 5, n: '밖' }, { id: 'c', x: 5, y: -1, n: '밖' },
    { id: 'd', x: '5', y: 5, n: '문자' }, { id: 'e', x: 5, y: 5 }, null, { id: 'f', x: NaN, y: 1, n: 'x' }, { id: 'g', x: 0, y: 100, n: '모서리', d: 7, c: 'z' }] });
  assert.deepEqual(Array.from(pins, p => p.id), ['a', 'p2', 'g']);
  assert.equal(pins[2].d, '7'); assert.equal(pins[2].c, 'z'); assert.equal(T.pinsOf(null).length, 0); assert.equal(T.pinsOf({}).length, 0);
});

test('핀 걸러내기: 끈 분류 · 검색어(이름 · 설명, 대소문자 무시)', () => {
  const { T } = load(), pins = T.pinsOf({ pins: [{ id: '1', x: 1, y: 1, c: 'a', n: '북쪽 지점', d: 'Alpha' }, { id: '2', x: 2, y: 2, c: 'b', n: '상점', d: '무기 판매' }, { id: '3', x: 3, y: 3, n: '이름만' }] });
  const ids = (on, q) => Array.from(T.visibleOf(pins, on, q), p => p.id);
  assert.deepEqual(ids({}, ''), ['1', '2', '3']); assert.deepEqual(ids({ a: false }, ''), ['2', '3']); assert.deepEqual(ids({ a: false, b: false }, ''), ['3'], '분류 없는 핀은 늘 보여요');
  assert.deepEqual(ids({}, '  알파 '), []); assert.deepEqual(ids({}, 'ALPHA'), ['1']); assert.deepEqual(ids({}, '무기'), ['2']); assert.deepEqual(ids({ b: false }, '무기'), []);
});

test('벡터 그림 다시 그릴 자리(hiRegion): 보이는 곳 + 여백, 그림 안으로 자르고, 픽셀 수 한도를 지켜요', () => {
  const { T } = load(), near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, a + ' ≈ ' + b);
  // 4096×4096 그림, 800×600 화면, 배율 1 에서 (1000, 2000) 이 화면 왼쪽 위
  let r = T.hiRegion({ s: 1, x: -1000, y: -2000 }, 800, 600, 4096, 4096, 1, 12e6, 0.25);
  near(r.x, 800); near(r.y, 1850); near(r.w, 1200); near(r.h, 900); assert.deepEqual([r.pw, r.ph], [1200, 900], '화면 픽셀 1:1');
  r = T.hiRegion({ s: 1, x: -1000, y: -2000 }, 800, 600, 4096, 4096, 2, 12e6, 0.25); assert.deepEqual([r.pw, r.ph], [2400, 1800], 'dpr 2 면 두 배 해상도');
  r = T.hiRegion({ s: 0.2, x: 100, y: 0 }, 800, 600, 4096, 4096, 1, 12e6, 0.25); near(r.x, 0); near(r.y, 0); assert.ok(r.x + r.w <= 4096 && r.y + r.h <= 4096, '그림 밖은 안 그려요');
  r = T.hiRegion({ s: 3, x: -3000, y: -3000 }, 1600, 1200, 4096, 4096, 2, 1e6, 0.25); assert.ok(r.pw * r.ph <= 1e6 * 1.01, '픽셀 수 한도'); near(r.pw / r.ph, r.w / r.h, 0.01);
  for (const bad of [null, { s: 0, x: 0, y: 0 }, { s: NaN, x: 0, y: 0 }]) assert.equal(T.hiRegion(bad, 800, 600, 4096, 4096, 1, 12e6, 0.25), null);
  assert.equal(T.hiRegion({ s: 1, x: 0, y: 0 }, 0, 600, 4096, 4096, 1, 12e6, 0.25), null); assert.equal(T.hiRegion({ s: 1, x: 0, y: 0 }, 800, 600, 0, 0, 1, 12e6, 0.25), null);
  assert.equal(T.isVec('data:image/svg+xml;base64,AAAA'), true); assert.equal(T.isVec('assets/inline/NTE_img_MapArt_main.svg'), true);
  for (const x of ['data:image/webp;base64,AAAA', 'assets/inline/NTE_img_MapArt_main.webp', '', null]) assert.equal(T.isVec(x), false, String(x));
});

test('그림 주소: 페이지 안 data 이미지와 사이트에서 빼낸 assets/inline 만 써요', () => {
  const ok = s => load({ maps: [{ id: 'm', art: 'm', pins: [] }] }, { m: s }).T.artOf({ art: 'm' });
  assert.equal(ok('data:image/webp;base64,AAAA'), 'data:image/webp;base64,AAAA'); assert.equal(ok('data:image/png;base64,AAAA'), 'data:image/png;base64,AAAA');
  assert.equal(ok('data:image/svg+xml;base64,AAAA'), 'data:image/svg+xml;base64,AAAA', '벡터(svg) data 주소');
  const compact = 'data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%3E%3C/svg%3E';
  assert.equal(ok(compact), compact, '아티팩트용: base64 대신 %XX 글자로 적은 벡터(svg) data 주소');
  assert.equal(load().T.isVec(compact), true);
  assert.equal(ok('assets/inline/NTE_img_MapArt_main.svg'), 'assets/inline/NTE_img_MapArt_main.svg');
  assert.equal(ok('assets/inline/NTE_img_MapArt_main.webp'), 'assets/inline/NTE_img_MapArt_main.webp');
  for (const bad of ['javascript:alert(1)', 'https://example.com/a.webp', 'data:text/html;base64,AAAA', 'data:image/svg+xml;utf8,<svg onload=alert(1)>', 'data:image/svg+xml,<svg/>', 'data:image/svg+xml;charset=utf-8,<svg onload=alert(1)>', 'data:image/svg+xml;charset=utf-8,%3Csvg%3E"', 'data:image/svg+xml;charset=utf-8,', 'data:image/webp;charset=utf-8,AAAA', '', null, 5, '//x/y.png', '../a.png']) assert.equal(ok(bad), '', String(bad));
  assert.equal(load().T.artOf({ art: 'none' }), '', '그림이 없으면 빈 값(= 준비 중 화면)'); assert.equal(load().T.artOf(null), '');
});

test('분류 색은 #rrggbb 꼴만 (스타일 속성에 들어가므로)', () => {
  const { T } = load();
  for (const c of ['#fff', '#2fe6ff', '#2FE6FF80']) assert.equal(T.colorOk(c), true, c);
  for (const c of ['red', 'red;background:url(x)', '#12', '#zzz', 'url(javascript:1)', '', null, 7, '#fff;x']) assert.equal(T.colorOk(c), false, String(c));
  const { T: T2 } = load({ cats: [{ id: 'a', n: '가', c: 'red;x' }, { id: '', n: '빈 id' }, { id: 'b' }, { id: 'c', n: '나', c: '#abc' }], maps: [] });
  assert.deepEqual(Array.from(T2.catsAll(), c => c.id + ':' + c.c), ['a:', 'c:#abc'], '이름 없는 분류 · id 없는 분류는 빼고, 나쁜 색은 빈 값');
});

test('자료 파일(content/map/map.js): 지도 id 가 겹치지 않고 핀 좌표 · 분류 연결이 맞아요', () => {
  const { win } = load(), d = win.NTE_MAP;
  assert.ok(Array.isArray(d.maps) && d.maps.length >= 1 && Array.isArray(d.cats));
  const cats = new Set(d.cats.map(c => c.id)); assert.equal(cats.size, d.cats.length, '분류 id 겹침');
  for (const c of d.cats) { assert.ok(c.id && c.n, '분류 id · 이름'); assert.match(c.c || '#000', /^#[0-9a-fA-F]{3,8}$/, c.id + ' 색'); }
  const ids = new Set();
  for (const m of d.maps) {
    assert.ok(m.id && m.name && m.art, '지도 id · name · art'); assert.ok(!ids.has(m.id), '지도 id 겹침 ' + m.id); ids.add(m.id);
    const seen = new Set();
    for (const p of m.pins || []) {
      assert.ok(p.id && p.n, m.id + ': 핀 id · 이름'); assert.ok(!seen.has(p.id), m.id + ' 핀 id 겹침 ' + p.id); seen.add(p.id);
      assert.ok(typeof p.x === 'number' && typeof p.y === 'number' && p.x >= 0 && p.x <= 100 && p.y >= 0 && p.y <= 100, m.id + '/' + p.id + ' 좌표는 0~100');
      if (p.c) assert.ok(cats.has(p.c), m.id + '/' + p.id + ' 분류 ' + p.c + ' 가 cats 에 없어요');
    }
  }
});

test('그림 자료(map-art.js): 지도마다 svg·webp 그림이에요', () => {
  const ctx = { }; vm.createContext(ctx); vm.runInContext(ART, ctx); const a = vm.runInContext('NM_ART', ctx);
  for (const [k, v] of Object.entries(a)) assert.match(v, /^data:image\/(svg\+xml|webp);base64,[A-Za-z0-9+/=]+$/, k + ' 은 svg·webp data 주소');
  if (/^data:image\/svg/.test(a.main || '')) {   // svg 지도는 스크립트·바깥 주소가 없어야 해요(타일 그림은 안에 박힌 data 주소만)
    const svg = Buffer.from(a.main.split(',')[1], 'base64').toString('utf8');
    assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 \d+ \d+" width="\d+" height="\d+"/);
    assert.doesNotMatch(svg, /<script|<foreignObject|<use|onload|@import|javascript:/i, 'svg 안에 스크립트·바깥 참조가 없어요');
    const hrefs = [...svg.matchAll(/(?:xlink:)?href="([^"]*)"/g)].map(m => m[1]);
    for (const h of hrefs) assert.match(h, /^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$/, '그림 주소는 안에 박힌 data 주소만 써요');
    assert.equal(hrefs.length, (svg.match(/<image /g) || []).length, '<image> 마다 그림 주소 하나');
    assert.ok((svg.match(/<(?:path|image|rect) /g) || []).length >= 10, '도형·타일 그림이 충분히 있어요');
    for (const m of svg.matchAll(/url\(#([A-Za-z0-9_-]+)\)/g)) assert.ok(svg.includes('id="' + m[1] + '"'), 'svg 안 참조 #' + m[1] + ' 가 정의돼 있어요');   // 가장자리 번짐·조각 가림막
  }
  const { win } = load();
  for (const m of win.NTE_MAP.maps) if (a[m.art]) assert.ok(a[m.art].length > 1000, m.id + ' 그림이 너무 작아요');
});

test('화면 연결: 빌드 목록 순서 · 자리 · 라우터 호출 · 안전한 출력', () => {
  const mf = JSON.parse(rd('apps/web/manifest.json').replace(/^\s*\/\/.*$/mg, '')).parts, at = n => mf.indexOf(n);
  for (const n of ['src/features/map/map.css', 'src/shared/assets/map-art.js', '../../content/map/map.js', 'src/features/map/map.js']) assert.ok(at(n) >= 0, n + ' 빌드 목록에 있어야 해요');
  assert.ok(at('src/shared/assets/map-art.js') < at('src/features/map/map.js') && at('../../content/map/map.js') < at('src/features/map/map.js') && at('src/features/map/map.js') < at('src/app/router-data.js'), '그림 · 자료 → 지도 코드 → 라우터 순서');
  const main = rd('apps/web/src/app/main.html'), nv = main.slice(main.indexOf('id="naps-view"'), main.indexOf('id="updates-view"'));
  assert.ok(nv.includes('id="nm-box"') && !nv.includes('준비 중이에요'), 'NAPS 화면에 지도 자리(#nm-box)');
  const rt = rd('apps/web/src/app/router-data.js');
  assert.match(rt, /if \(nps\) napsRender\(\); else napsLeave\(\);/, '들어오면 그리고 나가면 크게 보기를 풀어요');
  assert.ok(/esc\(p\.n\)/.test(JS) && /esc\(p\.d\)/.test(JS) && /esc\(c\.n\)/.test(JS) && /esc\(p\.id\)/.test(JS), '핀 이름 · 설명 · 분류 이름 · id 는 esc() 를 거쳐요');
  assert.ok(!/\.(onclick|onerror)\s*=\s*['"]/.test(JS) && !/eval\(|new Function|document\.write/.test(JS), '문자열 이벤트 · eval 없음');
  assert.ok(!/localStorage|sessionStorage|document\.cookie/.test(JS), '지도는 브라우저에 아무것도 저장하지 않아요');
  assert.ok(!/(?:^|[^\w$])fetch\(|XMLHttpRequest|sendBeacon/.test(JS), '지도는 어디에도 요청을 보내지 않아요');
});

test('시험용 숨은 문(NM_TEST) 말고는 전역에 napsRender · napsLeave 만 내놔요', () => {
  const { win } = load();
  assert.deepEqual(Object.keys(win).sort(), ['NM_TEST', 'NTE_MAP', 'napsLeave', 'napsRender']);
  assert.equal(typeof win.napsRender, 'function'); assert.equal(typeof win.napsLeave, 'function'); win.napsRender(); win.napsLeave();   // 화면이 없어도(자리 없음) 오류 없이 지나가요
});
