// 이미지 파일 이름 규칙: NTE_img_(사용처)_(이름).확장자 — 파일 · 이름표(shared/asset-names.js) · 데이터 · 코드가 서로 맞는지 확인해요.
// 사용처는 영어(PascalCase), 이름은 영어/한글(하이픈으로 단어를 이음). 밑줄(_)은 이름의 구분자라 사용처·이름 안에는 쓰지 않아요.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import vm from 'node:vm';
import { INLINE_NAME } from '../../tools/deploy/split_assets.mjs';

const site = new URL('../../character-site/', import.meta.url);
const rd = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const NAME = /^NTE_img_([A-Za-z]+)_([0-9A-Za-z가-힣ㄱ-ㆎ-]+)\.(webp|png|jpg|gif|svg)$/;
const USAGES = new Set(['Character', 'CharacterArt', 'Awaken', 'Skin', 'SkinThumb', 'SkinPrice', 'Skill', 'Material', 'ConsolePiece', 'ConsoleCoin', 'ConsoleEmblem', 'ConsoleShard', 'CharacterThumb', 'CharacterFace', 'CharacterDetail',
  'StatIcon', 'Ark', 'ArkType', 'BannerArk', 'BannerBg', 'BannerEvent', 'BannerHero', 'CalendarArt', 'Dice', 'Avatar', 'Logo', 'UpdateArt', 'NoticeArt', 'MaintArt', 'MapArt', 'Unused']);
const files = dir => readdirSync(new URL(dir, site)).filter(n => statSync(new URL(dir + n, site)).isFile());
const assetFiles = files('assets/'), inlineFiles = files('assets/inline/'), artFiles = files('art/');

function table() {
  const ctx = {}; vm.createContext(ctx); vm.runInContext(rd('apps/web/src/shared/asset-names.js'), ctx);
  return ctx;
}
const T = table(), ASSET = JSON.parse(JSON.stringify(T.ASSET_FILE));

test('이미지 파일 이름이 모두 NTE_img_(사용처)_(이름).확장자 형식이다(assets · assets/inline · art)', () => {
  for (const [dir, list] of [['assets', assetFiles], ['assets/inline', inlineFiles], ['art', artFiles]]) {
    assert.ok(list.length > 0, dir);
    const seen = new Set();
    for (const n of list) {
      const m = NAME.exec(n);
      assert.ok(m, `${dir}/${n} 이 규칙(NTE_img_<사용처>_<이름>.<확장자>)에 안 맞아요`);
      assert.ok(USAGES.has(m[1]) || (dir === 'assets/inline' && m[1] === 'Inline'), `${n}: 모르는 사용처 ${m[1]} (이 파일의 USAGES 에 더해 주세요)`);
      assert.equal(n, n.normalize('NFC'), `${n}: 한글은 NFC(조합형)로 저장해요`);
      assert.ok(Buffer.byteLength(n) <= 150, `${n}: 파일 이름이 너무 길어요`);
      assert.ok(!seen.has(n.toLowerCase()), `${n}: 대소문자만 다른 같은 이름이 있어요`); seen.add(n.toLowerCase());
    }
  }
  assert.deepEqual(assetFiles.filter(n => /^[0-9a-f]{32}\./.test(n)), [], '옛 <id>.webp 이름이 남아 있으면 안 돼요');
});

test('이름표(ASSET_FILE): id → 파일 이름이 1:1 이고 가리키는 파일이 모두 있으며, 이름표에 없는 이미지 파일이 없다', () => {
  const ids = Object.keys(ASSET), names = Object.values(ASSET);
  assert.ok(ids.length > 700);
  for (const [id, n] of Object.entries(ASSET)) {
    assert.match(id, /^[0-9a-f]{32}$/, id); assert.match(n, NAME, n); assert.ok(n.endsWith('.webp'), n);
    assert.ok(existsSync(new URL('assets/' + n, site)), '없는 파일: ' + n);
  }
  assert.equal(new Set(names).size, names.length, '같은 파일 이름을 가리키는 id 가 둘 이상');
  assert.deepEqual(assetFiles.filter(n => !names.includes(n)), [], '이름표에 없는 이미지 파일(새 그림은 shared/asset-names.js 에 한 줄 더해 주세요)');
});

test('assetPath · assetUrl · assetId: 정적은 파일 이름, 아티팩트는 /_blob/<id>, 되돌려 읽기', () => {
  const [id, n] = Object.entries(ASSET)[0];
  assert.equal(T.assetPath(id), 'assets/' + n);
  const art = table(), st = table(); vm.runInContext('var isStaticMode = false', art); vm.runInContext('var isStaticMode = true', st);
  assert.equal(art.assetUrl(id), '/_blob/' + id); assert.equal(st.assetUrl(id), 'assets/' + n); assert.equal(table().assetUrl(id), '/_blob/' + id, 'isStaticMode 가 없으면 아티팩트 쪽');
  const k = 'f'.repeat(32); assert.equal(T.assetPath(k), 'assets/' + k + '.webp', '이름표에 없는 id 는 옛 이름으로(시험이 따로 막아요)');
  for (const u of ['/_blob/' + id, 'assets/' + n, 'assets/' + encodeURIComponent(n), 'https://x.example/assets/' + encodeURIComponent(n), 'assets/' + id + '.webp']) assert.equal(T.assetId(u), id, u);
  for (const u of ['', null, undefined, 'https://example.com/a.png', 'assets/없는-파일.webp', '/_blob/abc', 'assets/%E0%A4%A']) assert.equal(T.assetId(u), '', String(u));
  assert.equal(T.assetId('constructor'), ''); assert.equal(T.assetPath('constructor'), 'assets/constructor.webp');
});

// 데이터가 가리키는 그림이 이름표에 있고, 그 이름의 사용처가 자리(필드)와 맞는지
const DATA = JSON.parse(rd('character-site/data/characters.json'));
const ID = /^(?:\/_blob\/|assets\/)([0-9a-f]{32})(?:\.webp)?$/;
function slots() {
  const out = [];   // [id, 기대 사용처 목록, 자리 설명]
  const add = (u, use, where) => { const m = typeof u === 'string' && ID.exec(u); if (m) out.push([m[1], use, where]); };
  for (const [cid, c] of Object.entries(DATA)) {
    for (const f of ['image', 'listImage', 'detailimagefh', 'awakenImage']) add(c[f], ['Character'], `${cid}.${f}`);
    (c.awakenIcons || []).forEach((u, i) => add(u, ['Awaken'], `${cid}.awakenIcons[${i}]`));
    (c.skins || []).forEach((s, i) => add(s && s.image, ['Skin'], `${cid}.skins[${i}].image`));
    Object.entries(c.skillIcons || {}).forEach(([k, u]) => add(u, ['Skill'], `${cid}.skillIcons.${k}`));
    const g = c.growth || {};
    for (const tab of ['level', 'ark', 'skill', 'console']) for (const row of (g[tab] || {}).mats || []) for (const it of row) if (it && typeof it === 'object') add(it.img, ['Material'], `${cid}.growth.${tab}.mats`);
    const rec = (g.console || {}).rec || {};
    (rec.imgs || []).forEach((u, i) => add(u, i === 0 ? ['ConsoleCoin'] : ['ConsolePiece'], `${cid}.growth.console.rec.imgs[${i}]`));
  }
  return out;
}
test('데이터(characters.json)가 쓰는 모든 그림이 이름표에 있고, 이름의 사용처가 자리와 맞는다', () => {
  const s = slots(); assert.ok(s.length > 1300, '자리 수 ' + s.length);
  for (const [id, use, where] of s) {
    assert.ok(ASSET[id], `${where}: 이름표에 없는 에셋 id ${id}`);
    assert.ok(use.includes(NAME.exec(ASSET[id])[1]), `${where}: ${ASSET[id]} 는 ${use.join('/')} 자리에 쓰는 이름이 아니에요`);
  }
  // /_blob/ 로 쓰인 값이 아니라 assets/<id>.webp 로 직접 적은 값은 없어야 해요(아티팩트 DB 와 같은 값을 쓰기 위해)
  assert.equal(/"assets\/[0-9a-f]{32}\.webp"/.test(rd('character-site/data/characters.json')), false);
  // 문장 속이 아니라 값이 정확히 /_blob/<id> 인 모든 곳이 이름표에 있다(위 자리 말고 다른 필드에 그림이 늘어도 잡아요)
  const all = new Set(); (function w(x) { if (typeof x === 'string') { const m = /^\/_blob\/([0-9a-f]{32})$/.exec(x); if (m) all.add(m[1]); } else if (x && typeof x === 'object') Object.values(x).forEach(w); })(DATA);
  for (const id of all) assert.ok(ASSET[id], '이름표에 없는 에셋 id ' + id);
});

test('코드 쪽 그림(스탯 아이콘 · 콘솔 코인 · 스킨 썸네일 · 각성 공명 아이콘)도 이름표에 있고 사용처가 맞는다', () => {
  const hex = s => [...s.matchAll(/'([0-9a-f]{32})'/g)].map(m => m[1]);
  const stat = hex(rd('apps/web/src/shared/stat-icons.js')); assert.ok(stat.length >= 15);
  for (const id of stat) assert.match(ASSET[id] || '', /^NTE_img_StatIcon_/, id);
  const coin = [...rd('apps/web/src/features/characters/gear.js').matchAll(/coin:\s*'([0-9a-f]{32})'/g)].map(m => m[1]); assert.ok(coin.length >= 12);
  for (const id of coin) assert.match(ASSET[id] || '', /^NTE_img_ConsoleCoin_/, id);
  const emb = [...rd('apps/web/src/features/characters/gear.js').matchAll(/emb:\s*'([0-9a-f]{32})'/g)].map(m => m[1]); assert.equal(emb.length, coin.length, '세트마다 문양(emb)이 하나씩');
  for (const id of emb) assert.match(ASSET[id] || '', /^NTE_img_ConsoleEmblem_/, id);
  assert.equal(new Set(emb).size, emb.length);
  const th = JSON.parse(/var SKIN_TH = (\{.*?\});/s.exec(rd('apps/web/src/shared/assets/skin-thumbs.js'))[1]);
  assert.ok(Object.keys(th).length > 100);
  for (const [sk, t] of Object.entries(th)) { assert.match(ASSET[sk] || '', /^NTE_img_Skin_/, sk); assert.match(ASSET[t] || '', /^NTE_img_SkinThumb_/, t); }
  const aw = /AW_RES_ID = '([0-9a-f]{32})'/.exec(rd('apps/web/src/features/awakening/awakening.js'))[1]; assert.equal(ASSET[aw], 'NTE_img_Awaken_공명-효과.webp');
});

test('스킨 썸네일: 정적(NTE_img_ 파일 이름)에서도 아티팩트(/_blob/)에서도 같은 썸네일을 찾는다', () => {
  const g = table(); vm.runInContext(rd('apps/web/src/shared/assets/skin-thumbs.js'), g);
  const src = rd('apps/web/src/features/media/gallery.js'); vm.runInContext(src.slice(src.indexOf('function skinThumb'), src.indexOf('function galSkins')), g);
  const th = g.SKIN_TH; let n = 0;
  for (const [sk, t] of Object.entries(th)) {
    assert.equal(g.skinThumb(g.assetPath(sk)), g.assetPath(t), '정적 ' + sk); assert.equal(g.skinThumb('/_blob/' + sk), '/_blob/' + t, '아티팩트 ' + sk);
    assert.equal(g.skinThumb(encodeURI(g.assetPath(sk))), g.assetPath(t), '주소가 %인코딩돼도 ' + sk); n++;
  }
  assert.ok(n > 100); assert.equal(g.skinThumb('https://example.com/a.png'), 'https://example.com/a.png'); assert.equal(g.skinThumb(''), '');
});

test('imageFile(원본 그림 파일 이름)이 character-site/art 에 실제로 있다', () => {
  let n = 0;
  for (const [cid, c] of Object.entries(DATA)) if (c.imageFile) { n++; assert.match(c.imageFile, NAME, cid); assert.ok(existsSync(new URL('art/' + c.imageFile, site)), cid + ' ' + c.imageFile); }
  assert.ok(n >= 24);
  for (const n2 of artFiles) assert.match(n2, /^NTE_img_CharacterArt_/, n2);
});

test('페이지 안에 내장했다 빼낸 이미지(assets/inline)는 모두 이름표(inline-names.json)에 있어 NTE_img_Inline_ 이름이 없고, 배너 이미지 검사(bnImg)를 통과한다', () => {
  const names = JSON.parse(rd('apps/web/inline-names.json'));
  for (const [h, base] of Object.entries(names)) { assert.match(h, /^[0-9a-f]{20}$/, h); assert.match(base + '.webp', NAME, base); }
  assert.deepEqual(inlineFiles.filter(n => n.startsWith('NTE_img_Inline_')), [], '이름이 없는 그림: apps/web/inline-names.json 에 내용 해시와 이름을 더해 주세요');
  assert.equal(new Set(Object.values(names)).size, Object.keys(names).length, '같은 이름이 둘 이상');
  for (const n of inlineFiles) assert.match(n, INLINE_NAME, n);
  const ctx = {}; vm.createContext(ctx); vm.runInContext(rd('apps/web/src/features/calendar/banner-img.js'), ctx);
  const html = rd('character-site/index.html');
  for (const n of inlineFiles) {
    if (n.endsWith('.svg')) { assert.match(n, /^NTE_img_MapArt_/, n + ': 벡터(svg)는 NAPS 지도 그림만 써요'); assert.equal(ctx.bnImg('assets/inline/' + n), '', '배너에는 svg 를 안 받아요'); }
    else assert.equal(ctx.bnImg('assets/inline/' + n), 'assets/inline/' + n, n);
    assert.ok(html.includes('assets/inline/' + n), '페이지가 안 쓰는 파일 ' + n);
  }
  assert.equal(ctx.bnImg('assets/inline/0123456789abcdef0123.webp'), '', '옛 해시 이름은 받지 않아요');
});

// ── 여기부터는 새 파일을 더할 때마다 같은 형식을 지키게 하는 시험이에요 ──
test('저장소의 모든 이미지·영상 파일 이름이 NTE_img_ / NTE_video_ 형식이다(지도 타일은 좌표가 이름이라 빼요)', () => {
  const VIDEO = /^NTE_video_[A-Z][A-Za-z]*_[0-9A-Za-z가-힣-]+\.(webm|mp4)$/, bad = []; let img = 0, vid = 0;
  const walk = dir => {
    for (const e of readdirSync(new URL('../../' + dir, import.meta.url), { withFileTypes: true })) {
      const path = dir + e.name, n = e.name;
      if (e.isDirectory()) { if (path !== 'content/map/source/tiles') walk(path + '/'); continue; }
      if (/\.(webp|png|jpe?g|gif|svg|avif)$/i.test(n)) { img++; if (!NAME.test(n) || n !== n.normalize('NFC')) bad.push(path); }
      else if (/\.(webm|mp4|mov)$/i.test(n)) { vid++; if (!VIDEO.test(n) || n !== n.normalize('NFC')) bad.push(path); }
    }
  };
  ['character-site/', 'apps/', 'content/'].forEach(walk);
  assert.ok(img > 1000 && vid >= 28, img + ' · ' + vid);
  assert.deepEqual(bad, [], '형식에 안 맞는 파일 이름(docs/data-model.md "이미지·영상 파일 이름")');
});

test('각성 영상(awakenAnim)은 NTE_video_Awaken_<캐릭터> 이고 파일이 모두 있으며, 안 쓰는 영상이 없다', () => {
  const used = new Set();
  for (const [cid, c] of Object.entries(DATA)) {
    const a = c.awakenAnim; if (!a) continue;
    const who = c.name.replace(/\s+/g, '-');
    for (const [u, name] of typeof a === 'string' ? [[a, who]] : [[a.male, who + '-남'], [a.female, who + '-여']]) {
      assert.equal(u, `assets/awakening/NTE_video_Awaken_${name}.webm`, cid); assert.ok(existsSync(new URL(u, site)), u); used.add(u.split('/').pop());
    }
  }
  assert.deepEqual(files('assets/awakening/').filter(n => !used.has(n)), []);
});
