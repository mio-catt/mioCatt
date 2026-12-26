import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const items = JSON.parse(read('character-site/data/item-gallery.json'));
const modal = read('apps/web/src/features/media/video-modal.js');
const gallery = read('apps/web/src/features/media/gallery.js');
const scope = vm.createContext({ esc: s => s.replaceAll('<', '&lt;') });
vm.runInContext(modal.slice(modal.indexOf('function arcInfoHtml('), modal.indexOf('function openVideo(')), scope);
vm.runInContext(gallery.slice(gallery.indexOf('function openGalThumb('), gallery.indexOf('var galNavI')), scope);

function checkFields(html) {
  assert.deepEqual([...html.matchAll(/class="vi-k">([^<]+)/g)].map(m => m[1]), ['등급', '획득처']);
  assert.equal([...html.matchAll(/class="vi-v">[^<]+</g)].length, 2);
  assert.match(html, /class="vi-d">[^<]+<\/p>/);
  assert.match(html, /class="vi-d vi-bubble"><em>[^<]+<\/em>/);
}

test('도감의 모든 이미지와 공유 아이템에 같은 상세 양식을 적용한다', () => {
  assert.ok(items.length);
  for (const item of items) {
    for (const entry of [item, ...(item.variants || [])]) {
      assert.ok(entry.n.trim(), item.fn);
      checkFields(scope.arcInfoHtml(entry));
    }
  }
  const dice = items.find(x => x.fn.endsWith('giftpackage-dice-03.webp'));
  assert.equal(dice.n, '시계 주사위 패키지');
  assert.match(scope.arcInfoHtml(dice), /vi-v">S</);
  const skin = items.find(x => x.n === '하늘의 뜻');
  assert.match(scope.arcInfoHtml(skin), /쇼핑몰 구매를 통해 획득/);
});

test('도감에서 정보가 누락되어도 이미지 전용 창으로 돌아가지 않는다', () => {
  scope.$ = () => ({});
  const thumb = { hasAttribute: k => k === 'data-arc', getAttribute: k => k === 'data-idx' ? '0' : 'test' };
  for (const item of [null, {}, { d: ' ', fl: '<test>' }]) {
    scope.ARC_DATA = [item];
    let panel;
    scope.openVideo = (kind, img, title, key, info) => { panel = info; };
    scope.openGalThumb(thumb);
    checkFields(panel);
    assert.match(panel, /미등록/);
    assert.doesNotMatch(panel, /<test>/);
  }
});
