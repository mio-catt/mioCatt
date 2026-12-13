// 큰 base64 이미지를 파일로 빼는 빌드(WEB-01·ASSET-01): 순수 함수 시험 + 저장소의 Pages 용 페이지 점검
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { splitAssets, inlineName, INLINE_NAME } from '../../tools/deploy/split_assets.mjs';

const b64 = n => Buffer.alloc(n, 7).toString('base64');
const big = 'data:image/webp;base64,' + b64(4000), big2 = 'data:image/png;base64,' + b64(5000), small = 'data:image/png;base64,' + b64(900);

const hashOf = bytes => createHash('sha256').update(bytes).digest('hex').slice(0, 20);
test('큰 이미지는 NTE_img_ 이름의 파일로 빼고 주소로 바꾸며, 같은 바이트는 한 파일로 합친다(이름표가 없으면 NTE_img_Inline_<해시>)', () => {
  const html = `<img src="${big}"><style>a{background:url(${big2})}</style><script>var X='${big}';</script>`;
  const r = splitAssets(html, { minBytes: 3000, urlPrefix: 'assets/inline/' });
  assert.equal(r.moved, 3);
  assert.equal(r.files.size, 2, '같은 이미지(webp)는 한 파일');
  for (const [name, bytes] of r.files) {
    assert.match(name, /^NTE_img_Inline_[0-9a-f]{20}\.(webp|png)$/);
    assert.match(name, INLINE_NAME);
    assert.equal(name.slice(15, 35), hashOf(bytes), '이름표가 없을 때 이름 = NTE_img_Inline_ + 내용 해시');
    assert.ok(r.html.includes('assets/inline/' + name));
  }
  assert.doesNotMatch(r.html, /data:image/);
  assert.match(r.html, /<img src="assets\/inline\/NTE_img_Inline_[0-9a-f]{20}\.webp">/);
  assert.match(r.html, /url\(assets\/inline\/NTE_img_Inline_[0-9a-f]{20}\.png\)/);
});
test('이름표(names)에 내용 해시가 있으면 그 이름으로 저장한다', () => {
  const h = hashOf(Buffer.alloc(4000, 7)), r = splitAssets(`<img src="${big}">`, { minBytes: 3000, names: { [h]: 'NTE_img_Ark_폭발-현장' } });
  assert.deepEqual([...r.files.keys()], ['NTE_img_Ark_폭발-현장.webp']);
  assert.match(r.html, /<img src="assets\/inline\/NTE_img_Ark_폭발-현장\.webp">/);
  assert.equal(inlineName('x', 'png', null), 'NTE_img_Inline_x.png'); assert.equal(inlineName('x', 'png', { y: 'NTE_img_A_b' }), 'NTE_img_Inline_x.png');
});
test('작은 이미지·깨진 base64·조각난 주소는 그대로 둔다', () => {
  const html = `<img src="${small}"><img src="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=="><i a="data:image/png;base64,">`;
  const r = splitAssets(html);
  assert.equal(r.html, html); assert.equal(r.files.size, 0); assert.equal(r.moved, 0);
  const cut = 'data:image/png;base64,' + b64(4000).slice(0, -1);   // 길이가 4의 배수가 아니라 되돌려 만들면 달라지는 값
  assert.equal(splitAssets(cut, { minBytes: 3000 }).html, cut);
});
test('파일로 뺀 바이트를 base64 로 다시 붙이면 원본 주소와 같다(되돌릴 수 있다)', () => {
  const src = `<img src="${big}">`, r = splitAssets(src, { minBytes: 3000 }), [[name, bytes]] = [...r.files];
  assert.equal(r.html.replace('assets/inline/' + name, 'data:image/webp;base64,' + bytes.toString('base64')), src);
});

test('저장소의 Pages 용 페이지: 큰 data: 이미지가 없고, 가리키는 이미지 파일이 모두 있으며, 쓰이지 않는 파일이 없다', () => {
  const dir = new URL('../../character-site/', import.meta.url), html = readFileSync(new URL('index.html', dir), 'utf8');
  const big = [...html.matchAll(/data:image\/[a-z]+;base64,([A-Za-z0-9+/=]+)/g)].filter(m => m[1].length > 4000);
  assert.equal(big.length, 0, '큰 base64 이미지가 남아 있으면 안 돼요');
  const used = new Set([...html.matchAll(/assets\/inline\/(NTE_img_[A-Za-z]+_[0-9A-Za-z\uAC00-\uD7A3\u3131-\u318E-]+\.(?:webp|png|jpg|gif|svg))/g)].map(m => m[1]));
  for (const n of used) assert.match(n, INLINE_NAME, n);
  assert.doesNotMatch(html, /assets\/inline\/[0-9a-f]{20}\./, '옛 해시 이름이 남아 있으면 안 돼요');
  assert.ok(used.size > 20, '분리된 이미지가 있어야 해요');
  for (const n of used) { const f = new URL('assets/inline/' + n, dir); assert.ok(existsSync(f), '없는 파일: ' + n); assert.ok(statSync(f).size > 0); }
  assert.deepEqual(readdirSync(new URL('assets/inline/', dir)).filter(n => !used.has(n)), [], '쓰이지 않는 파일');
  assert.ok(html.length < 1.2e6, 'Pages 용 페이지는 가벼워야 해요(' + html.length + '자)');
});
