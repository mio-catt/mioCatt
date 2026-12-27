import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import vm from 'node:vm';

const at = path => new URL('../../' + path, import.meta.url);
const read = path => readFileSync(at(path), 'utf8');
const items = JSON.parse(read('character-site/data/item-gallery.json'));
const chars = JSON.parse(read('character-site/data/characters.json'));
const bond = read('apps/web/src/features/characters/bond.js');
const scope = vm.createContext({ isStaticMode: true, ARC_DATA: items });
vm.runInContext(bond.slice(bond.indexOf('function bnArcNames('), bond.indexOf('function bnGiftDataReady(')), scope);

test('인연 선물·보상은 모두 도감 그림을 찾는다(빈칸이 없다)', () => {
  const names = Object.values(chars).flatMap(c => [
    ...(c.bondGifts || []).map(g => g.name), ...(c.bondRewards || []).flatMap(r => r.items)]);
  assert.ok(names.length > 300);
  for (const name of new Set(names)) {
    const hit = scope.bnGiftLookup(name);
    if (hit.portrait) {
      assert.match(hit.data.id, /^(Friendship_[1-4]_1071|Fashion_character_1044_nighty)$/);
      assert.ok(existsSync(at('character-site/assets/' + hit.portrait)), '대표 이미지 없음: ' + name);
      continue;
    }
    assert.ok(hit.fn, '그림 없음: ' + name);
    assert.ok(existsSync(at('character-site/assets/archive/' + hit.fn)), '파일 없음: ' + hit.fn);
  }
});

test('선물이 공개된 캐릭터는 10단계 보상을 제공하며 동명 아이템은 ID로 구분한다', () => {
  const published = Object.values(chars).filter(c => c.bondGifts?.length);
  assert.ok(published.length >= 27);
  for (const c of published) {
    assert.deepEqual(c.bondRewards.map(r => r.level), [1,2,3,4,5,6,7,8,9,10]);
    for (const r of c.bondRewards) for (const name of r.items) {
      const it = scope.bnGiftLookup(name).data;
      if (it.id.startsWith('Friendship_')) assert.ok(it.n.endsWith(c.name), name);
    }
  }
  assert.equal(scope.bnGiftLookup('토마토 100% 젤리').data.id, 'Food_100');
  assert.equal(scope.bnGiftLookup('구비치 오리지널 감자칩').data.id, 'Food_012');
  const profile = scope.bnGiftLookup('프로필 「앨리베이터」').data;
  assert.equal(profile.id, 'Universal_avatar1_1044');
  assert.equal(profile.d, '프로필: 앨리베이터 획득');
  assert.match(profile.fl, /^완벽한 앨리 공주님/);
  assert.match(profile.src, /앨리 인연 Lv\.8/);
  assert.ok(chars.p26.bondRewards[7].items.includes('프로필 「앨리베이터」'));
});

test('수량·종류가 붙은 보상 이름을 알맞은 도감 항목으로 잇는다', () => {
  const fn = name => scope.bnGiftLookup(name).fn;
  assert.match(fn('환석 ×10'), /Ringstone/);
  assert.match(fn('비틀 코인 ×20,000'), /item-Coin-Beetle/); // 미니게임 전용 동전 그림이 아니라 화폐 그림
  assert.match(fn('코스튬 「유연한 사고」'), /256-Fashion-1078-nighty/);
  assert.match(fn('프로필 「유연한 사고」'), /Avatar-Fashion-1078-nighty/);
  assert.equal(fn('없는 아이템 ×3'), undefined);
});

test('음성 기록은 요약이 아니라 대사로 채운다', () => { // 요약은 문장 부호 없이 명사로 끝나요
  for (const c of Object.values(chars)) for (const list of Object.values(c.voiceLines || {})) {
    const lines = list.filter(l => l.text);
    const bare = lines.filter(l => !/[.!?…~」)♪—\-]$/.test(l.text.trim()));
    assert.ok(bare.length <= lines.length * 0.2, `${c.name}: 요약으로 보이는 항목 ${bare.length}/${lines.length}`);
  }
});

test('프로필 정보는 한두 줄 요약이 아니라 본문으로 채운다', () => { // 가장 짧은 캐릭터도 편당 평균 200자가 넘어요
  for (const c of Object.values(chars)) {
    const info = c.profileInfo || [];
    if (!info.length) continue;
    const avg = info.reduce((n, i) => n + i.text.length, 0) / info.length;
    assert.ok(avg >= 200, `${c.name}: 편당 평균 ${Math.round(avg)}자`);
  }
});
