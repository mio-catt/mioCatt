// 목록 카드 · 파티 아바타 · 상세 일러스트용 '작은 그림'(tools/deploy/make_card_thumbs.py) — 짝 표 · 파일 · 데이터가 서로 맞고, 화면 코드가 값이 다르면 원본으로 돌아가는지 확인해요(이슈 #2 WEB-14).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';

const rd = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const DATA = JSON.parse(rd('character-site/data/characters.json'));
const names = rd('apps/web/src/shared/asset-names.js');
const table = rd('apps/web/src/shared/assets/card-thumbs.js');
const list = rd('apps/web/src/features/characters/list.js');

function load(isStatic) {
  const ctx = { esc: s => String(s == null ? '' : s).replace(/[&<>"']/g, ch => '&#' + ch.charCodeAt(0) + ';'), EMIMG: {}, ELEMENT_ICONS: {}, isStaticMode: isStatic, Math, Object, parseFloat, isFinite, String,
    $: () => ({ addEventListener() {} }), document: { addEventListener() {}, body: { classList: { contains: () => false } } } };   // list.js 는 불러올 때 이벤트 연결만 해서 가짜 DOM 으로 충분해요
  vm.createContext(ctx); vm.runInContext(names, ctx); vm.runInContext(table, ctx); vm.runInContext(list, ctx); return ctx;
}
const T = load(true), A = load(false);
const CARD = JSON.parse(JSON.stringify(T.CARD_TH)), FACE = JSON.parse(JSON.stringify(T.FACE_TH)), DETAIL = JSON.parse(JSON.stringify(T.DETAIL_TH)), ASSET = JSON.parse(JSON.stringify(T.ASSET_FILE));
const blob = u => (/^\/_blob\/([0-9a-f]{32})$/.exec(u || '') || [])[1];
const shown = Object.values(DATA).filter(c => blob(c.listImage || c.image));   // 목록 카드·파티 아바타가 쓰는 그림이 있는 캐릭터

test('임시 일러스트는 빈 칸에만 연결하고 공식 이미지가 들어오면 전신과 썸네일 모두 교체한다', () => {
  for (const ctx of [load(true), load(false)]) for (const [name, slug] of [['네모', 'Nemo'], ['도요', 'Yao']]) {   // 사이트·아티팩트 모두 같은 파일 주소
    const c = { name };
    ctx.applyPreviewArt(c);
    for (const [kind, src] of [['', c.image], ['Thumb', ctx.cardThumb(c, c.image)], ['Face', ctx.faceThumb(c.image)]]) {
      assert.equal(src, 'assets/NTE_img_Character' + kind + '_' + slug + '-preview.webp');
      assert.ok(existsSync(new URL('../../character-site/' + src, import.meta.url)));
    }
    for (const field of ['image', 'listImage', 'detailimagefh']) {
      const official = { name, [field]: 'assets/official.webp' };
      ctx.applyPreviewArt(official);
      assert.equal(official.image, 'assets/official.webp');
      assert.equal(ctx.faceThumb(official.image), '');
      assert.equal(ctx.cardThumb(official, official.image), '');
    }
  }
  const other = { name: '다른 캐릭터' };
  T.applyPreviewArt(other);
  assert.equal(other.image, undefined);
  assert.match(rd('apps/web/src/app/router-data.js'), /\n    store\.forEach\(applyPreviewArt\);/, '아티팩트에서도 임시 그림을 연결해요');
});

test('짝 표: 그림이 있는 캐릭터마다 카드·얼굴 작은 그림이 있고, 이름표(CharacterThumb · CharacterFace)와 파일이 맞는다', () => {
  assert.ok(shown.length >= 20);
  for (const c of shown) {
    const id = blob(c.listImage || c.image);
    assert.ok(CARD[id], `${c.name}: 카드 작은 그림이 없어요 — python3 tools/deploy/make_card_thumbs.py make 후 아티팩트에 올려 apply 하세요`);
    assert.ok(FACE[id], `${c.name}: 얼굴 작은 그림이 없어요`);
    assert.match(ASSET[CARD[id][0]] || '', /^NTE_img_CharacterThumb_/, c.name);
    assert.match(ASSET[FACE[id]] || '', /^NTE_img_CharacterFace_/, c.name);
    for (const f of [ASSET[CARD[id][0]], ASSET[FACE[id]]]) assert.ok(existsSync(new URL('../../character-site/assets/' + f, import.meta.url)), '없는 파일: ' + f);
  }
  assert.equal(Object.keys(CARD).length, new Set(shown.map(c => blob(c.listImage || c.image))).size, '원본 그림이 바뀐 낡은 짝이 남아 있지 않아요');
  assert.equal(Object.keys(CARD).length, Object.keys(FACE).length);
  // 상세 일러스트: 원본이 1400px 보다 넓은 것만(감정사의 -상세 1000px 처럼 이미 작은 건 그대로)
  const wide = f => { const b = readFileSync(new URL('../../character-site/assets/' + f, import.meta.url)); return 1 + b.readUIntLE(24, 3) > 1400; };
  const detailIds = new Set(Object.values(DATA).map(c => blob(c.detailimagefh || c.image)).filter(id => id && ASSET[id] && wide(ASSET[id])));
  assert.deepEqual(Object.keys(DETAIL).sort(), [...detailIds].sort(), '상세 짝이 원본 그림 목록과 같아야 해요(원본이 바뀌었거나 빠졌어요)');
  for (const [id, d] of Object.entries(DETAIL)) assert.match(ASSET[d] || '', /^NTE_img_CharacterDetail_/, id);
  const used = [...Object.values(CARD).map(v => v[0]), ...Object.values(FACE), ...Object.values(DETAIL)];
  assert.equal(new Set(used).size, used.length, '같은 작은 그림 id 가 둘 이상');
});

test('짝 표의 확대·위치 값이 지금 데이터(cardZoom · cardX · cardY, 없으면 2.2 · 56 · 9)와 같다 — 다르면 작은 그림을 다시 만들어야 해요', () => {
  for (const c of shown) {
    const t = CARD[blob(c.listImage || c.image)], n = (v, d) => { const f = parseFloat(v); return isFinite(f) ? f : d; };
    assert.deepEqual([t[1], t[2], t[3]], [n(c.cardZoom, 2.2), n(c.cardX, 56), n(c.cardY, 9)], `${c.name}: 카드 확대·위치가 바뀌었어요 — make_card_thumbs.py make · apply 로 다시 만드세요`);
  }
});

test('작은 그림 파일 크기: 카드 600×800 · 얼굴 144×144 WebP, 원본보다 훨씬 작다', () => {
  const dim = f => { const b = readFileSync(new URL('../../character-site/assets/' + f, import.meta.url)); assert.equal(b.toString('latin1', 0, 4), 'RIFF'); assert.equal(b.toString('latin1', 8, 12), 'WEBP');
    assert.equal(b.toString('latin1', 12, 16), 'VP8X'); return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3), b.length]; };
  for (const c of shown) {
    const id = blob(c.listImage || c.image), card = dim(ASSET[CARD[id][0]]), face = dim(ASSET[FACE[id]]), orig = readFileSync(new URL('../../character-site/assets/' + ASSET[id], import.meta.url)).length;
    assert.deepEqual(card.slice(0, 2), [600, 800], c.name); assert.deepEqual(face.slice(0, 2), [144, 144], c.name);
    const did = blob(c.detailimagefh || c.image);
    if (DETAIL[did]) { const dd = dim(ASSET[DETAIL[did]]), dorig = readFileSync(new URL('../../character-site/assets/' + ASSET[did], import.meta.url)).length; assert.equal(dd[0], 1152, c.name); assert.ok(dd[2] < 330 * 1024 && dd[2] < dorig * 0.8, `${c.name}: 상세 그림이 원본의 80% 이하여야 해요`); }
    assert.ok(card[2] < 150 * 1024 && face[2] < 20 * 1024, `${c.name}: 작은 그림이 너무 커요`);
    assert.ok(card[2] < orig, `${c.name}: 원본보다 작아야 해요`);
  }
});

test('화면 코드: 카드는 값이 같을 때만 작은 그림(.art.th)을 쓰고, 값이 다르거나 상세·모르는 그림이면 원본으로 간다', () => {
  const c = shown.find(x => x.cardZoom) || shown[0], id = blob(c.listImage || c.image), file = ASSET[CARD[id][0]];
  const orig = { ...c, listImage: T.assetPath(id), image: T.assetPath(id) };    // 정적 사이트: 데이터의 /_blob/<id> 가 파일 주소로 바뀐 모습
  let h = T.artHtml(orig, true);
  assert.match(h, /class="art th"/); assert.ok(h.includes('src="assets/' + file + '"'), '정적: 이름표의 파일 주소');
  assert.ok(A.artHtml({ ...c }, true).includes('src="/_blob/' + CARD[id][0] + '"'), '아티팩트: /_blob/<id>');
  h = T.artHtml({ ...orig, cardZoom: (parseFloat(c.cardZoom) || 2.2) + 0.1 }, true);
  assert.doesNotMatch(h, /art th/, '확대 값이 바뀌면 작은 그림을 쓰지 않아요'); assert.ok(h.includes(ASSET[id]) || h.includes(encodeURI(ASSET[id])) || h.includes('assets/'), '원본 그림');
  assert.doesNotMatch(T.artHtml(orig, false), /art th/, '상세 화면은 원본 그림');
  assert.doesNotMatch(T.artHtml({ ...c, listImage: '/_blob/' + 'e'.repeat(32), image: '/_blob/' + 'e'.repeat(32) }, true), /art th/, '짝에 없는 그림은 원본');
  assert.equal(T.artHtml({ name: 'x' }, true), '<div class="art"></div>', '그림이 없으면 빈 칸(오류 없음)');
});

test('화면 코드: 상세는 줄인 그림(DETAIL_TH)을 쓰고, 확대(zoom)가 1 보다 크거나 모르는 그림이면 원본으로 간다', () => {
  const c = Object.values(DATA).find(x => DETAIL[blob(x.detailimagefh || x.image)] && !(parseFloat(x.zoom) > 1)), id = blob(c.detailimagefh || c.image);
  const orig = { ...c, detailimagefh: undefined, image: T.assetPath(id) };
  let h = T.artHtml(orig, false);
  assert.ok(h.includes('src="assets/' + ASSET[DETAIL[id]] + '"'), '정적: 줄인 그림'); assert.doesNotMatch(h, /art th/, '상세는 .th(확대 끔) 클래스를 쓰지 않아요 — 줄이기만 했어요');
  assert.ok(A.artHtml({ ...c, detailimagefh: undefined }, false).includes('src="/_blob/' + DETAIL[id] + '"'), '아티팩트: /_blob/<id>');
  assert.ok(!T.artHtml({ ...orig, zoom: 1.2 }, false).includes(ASSET[DETAIL[id]]), 'zoom > 1 은 원본');
  assert.ok(T.artHtml({ ...orig, zoom: 1 }, false).includes(ASSET[DETAIL[id]]), 'zoom 1 은 줄인 그림');
  assert.ok(!T.artHtml({ ...c, detailimagefh: undefined, image: '/_blob/' + 'e'.repeat(32) }, false).includes('CharacterDetail'), '짝에 없는 그림은 원본');
  const z = Object.values(DATA).find(x => parseFloat(x.zoom) > 1);   // 지금 데이터에서 zoom 이 있는 캐릭터(라크리모사)
  if (z) assert.ok(!T.artHtml({ ...z, image: T.assetPath(blob(z.detailimagefh || z.image)), detailimagefh: undefined }, false).includes('CharacterDetail'), z.name + ': zoom 이 있으면 원본');
  assert.equal(T.artHtml(c, true).includes('CharacterDetail'), false, '목록 카드는 상세 그림을 쓰지 않아요');
});

test('화면 코드: 파티 아바타용 얼굴 그림은 원본 id 로 찾고, 모르면 빈 값', () => {
  const c = shown[0], id = blob(c.listImage || c.image);
  assert.equal(T.faceThumb(T.assetPath(id)), T.assetPath(FACE[id]));
  assert.equal(A.faceThumb('/_blob/' + id), '/_blob/' + FACE[id]);
  assert.equal(T.faceThumb('https://example.com/a.png'), ''); assert.equal(T.faceThumb(''), ''); assert.equal(T.faceThumb(undefined), '');
});

test('CSS: 작은 그림은 확대를 끄고(.art.th · .pt-av.th), 원래 규칙(확대)은 그대로 있다', () => {
  const cards = rd('apps/web/src/features/characters/list-cards.css'), party = rd('apps/web/src/features/parties/parties.css');
  assert.match(cards, /\.mini \.art img \{[^}]*transform: scale\(var\(--cz, 2\.2\)\)/); assert.match(cards, /\.mini \.art\.th img \{[^}]*transform: none/);
  assert.match(party, /\.pt-av img \{[^}]*transform: scale\(2\.4\)[^}]*transform-origin: 50% 13%/); assert.match(party, /\.pt-av\.th img \{[^}]*transform: none/);
});

test('원형 아이콘은 캐릭터별로 지정한 얼굴 위치와 배율을 사용한다', () => {
  const ctx = load(true);
  for (const name of Object.keys(ctx.AVATAR_FIT)) {
    const c = { ...Object.values(DATA).find(x => x.name === name), name };
    ctx.applyPreviewArt(c);
    const html = ctx.avatarImg(c);
    assert.match(html, /nte-avatar/, name);
    assert.match(html, /--ax:.*--ay:.*--az:/, name);
    assert.doesNotMatch(html, /NaN|Infinity/, name);
  }
  assert.equal(ctx.avatarImg({ name: '미등록' }), '');
});
