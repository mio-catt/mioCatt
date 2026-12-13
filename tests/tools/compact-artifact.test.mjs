// 아티팩트용 한 파일에서 큰 지도 SVG 를 base64 대신 글자로 넣는 순수 함수 시험(용량 한도 16MB 아끼기)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { compactSvgUris, encodeSvgText, COMPACT_SVG } from '../../tools/deploy/compact_artifact.mjs';

const jpg = Buffer.alloc(3000, 7).toString('base64');   // 안에 박힌 base64 그림 흉내(글자 + / = 는 그대로 남아야 해요)
const svgText = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><defs><filter id="f"/></defs><g filter="url(#f)"><image href="data:image/jpeg;base64,${jpg}" x="1" y="2"/></g><!-- 한글 주석 & 따옴표 ' --></svg>\n`;
const b64 = Buffer.from(svgText, 'utf8').toString('base64');
const uriB64 = 'data:image/svg+xml;base64,' + b64;
const decode = uri => decodeURIComponent(uri.slice(uri.indexOf(',') + 1));

test('큰 SVG 는 글자로 바꾸고, 되돌리면 한 글자도 안 달라지며, 더 짧아진다', () => {
  const html = `<script>var NM_ART = {"main": "${uriB64}"};</script>`;
  const r = compactSvgUris(html, { minChars: 1000 });
  assert.equal(r.count, 1);
  const m = /"(data:image\/svg\+xml;charset=utf-8,[^"]+)"/.exec(r.html);
  assert.ok(m, '글자 주소로 바뀜');
  assert.equal(decode(m[1]), svgText, '주소를 풀면 원래 SVG 와 같아요');
  assert.ok(r.html.length < html.length && r.saved === html.length - r.html.length, '줄어든 만큼을 알려 줘요');
  assert.match(m[1], COMPACT_SVG);
  assert.ok(m[1].includes(jpg), '안에 박힌 base64 그림은 그대로(늘어나지 않음)');
});
test('주소에는 < > " # 공백 줄바꿈 한글이 그대로 남지 않아서 <script> 안에서도 안전하다', () => {
  const enc = encodeSvgText(svgText);
  assert.doesNotMatch(enc, /[<>"'#\s&\\]|[^\x21-\x7e]/);
  assert.equal(decodeURIComponent(enc), svgText);
  assert.equal(encodeSvgText('가😀a'), '%EA%B0%80%F0%9F%98%80a', '유니코드(이모지 포함)는 UTF-8 바이트로');
  assert.equal(encodeSvgText('%'), '%25');
});
test('작은 SVG · 깨진 base64 · UTF-8 이 아닌 바이트 · 줄어들지 않는 것은 그대로 둔다', () => {
  assert.equal(compactSvgUris(uriB64).html, uriB64, '기본 문턱(10만 자)보다 작으면 그대로');
  const cut = 'data:image/svg+xml;base64,' + b64.slice(0, -1);
  assert.equal(compactSvgUris(cut, { minChars: 10 }).html, cut);
  const bin = 'data:image/svg+xml;base64,' + Buffer.from([0xff, 0xfe, 0xfd, 0x80, 0x81, 0x82, 0x83, 0x84]).toString('base64');
  assert.equal(compactSvgUris(bin, { minChars: 4 }).html, bin);
  const webp = 'data:image/webp;base64,' + b64;
  assert.equal(compactSvgUris(webp, { minChars: 10 }).html, webp, 'svg 가 아니면 건드리지 않아요');
  const marks = 'data:image/svg+xml;base64,' + Buffer.from('<>"#<>"#<>"#', 'utf8').toString('base64');   // 거의 다 %XX 가 되면 오히려 길어져서 그대로
  assert.equal(compactSvgUris(marks, { minChars: 4 }).html, marks);
});
test('저장소의 지도 SVG: 글자로 바꿨다가 풀면 character-site 의 파일과 바이트가 같다', () => {
  const art = readFileSync(new URL('../../apps/web/src/shared/assets/map-art.js', import.meta.url), 'utf8');
  const file = new URL('../../character-site/assets/inline/NTE_img_MapArt_main.svg', import.meta.url);
  if (!existsSync(file)) return;
  const r = compactSvgUris(art);
  assert.equal(r.count, 1);
  const uri = /"(data:image\/svg\+xml;charset=utf-8,[^"]+)"/.exec(r.html)[1];
  assert.match(uri, COMPACT_SVG);
  assert.ok(Buffer.from(decode(uri), 'utf8').equals(readFileSync(file)), '풀면 사이트용 SVG 파일과 같아요');
  assert.ok(r.html.length < art.length * 0.8, '약 1/4 줄어요');
  assert.doesNotMatch(r.html, /<\/script|<!--/i);
});
