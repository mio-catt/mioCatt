// 능력치 아이콘(shared/stat-icons.js) + 육성 탭 콘솔 '스탯 추천' 줄의 검은 동그라미 라벨 — 화면 없이 해당 코드만 실행해요.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';

const rd = p => readFileSync(new URL('../../apps/web/src/' + p, import.meta.url), 'utf8');
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const safeUrl = u => (typeof u === 'string' && /^(https:\/\/|\/_blob\/|assets\/)/.test(u) ? u : '');
const stub = { addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; } };
function load(extra) {
  const ctx = { esc, safeUrl, $: () => stub, Array, String, Object, RegExp, Math, Number, parseInt, isFinite, isNaN, JSON, ...extra };
  vm.createContext(ctx);
  for (const f of ['shared/asset-names.js', 'shared/stat-icons.js', 'features/growth/calculator.js', 'features/growth/guide.js', 'features/growth/materials-legacy.js', 'features/growth/growth.js']) vm.runInContext(rd(f), ctx);
  return ctx;
}
const EL = { am: '8d1269dc708fd8112af5c61b56ef568b', ryeong: '63a15c50d8c144a227831382667a3a71', hon: 'a2ed9b0784408ee50d305c4c586a8b84', ju: '1a516305a0206b0be05edf358567950a', sang: 'ffb81c3a26cd88ce7b410a158d8688e1', bit: '44eaabf66ba6d8504101db9457bb2889' };
const IDS = { gen: 'a923afb896b063d64c6fe720e170409f', mind: '532cf56866b6b81b36f1ea7f85b2188b', heal: 'd2f8721595b41429729b8a4e0396fc54', atk: '6a6721b7cacf0e008b36f7504f9e8dba', crit: '97bb26bea1421bb19d1f39b757a56edc', critdmg: '81c2bd38e880830650d2dbb0f284bf1c', hp: 'a78cbd740aaaf1dd5533d2bd061d2e14', def: '9a21f1365faabca1365a8ffd5e8630af', brk: '93010a2b262172253326beb9b298ab4d', energy: '92ec76b6b1e8e77d8d6186300d854466' };

test('이름 → 아이콘: 능력치 7종 + 통용·정신 피해 증강 · 치료 보너스 · 속성 이능력 피해 증강 6종, 끝의 % 와 띄어쓰기는 무시', () => {
  const g = load();
  const want = { '공격력': IDS.atk, '공격력%': IDS.atk, '공격력 %': IDS.atk, '치명 확률': IDS.crit, '치명 피해': IDS.critdmg, 'HP': IDS.hp, 'HP%': IDS.hp, '방어력': IDS.def, '방어력%': IDS.def, '붕괴 강도': IDS.brk, '에너지 충전 효율': IDS.energy, '통용 피해 증강': IDS.gen, '정신 피해 증강': IDS.mind, '치료 보너스': IDS.heal,
    '암속성 이능력 피해 증강': EL.am, '령속성 이능력 피해 증강': EL.ryeong, '혼속성 이능력 피해 증강': EL.hon, '주속성 이능력 피해 증강': EL.ju, '상속성 이능력 피해 증강': EL.sang, '빛속성 이능력 피해 증강': EL.bit };
  for (const [k, v] of Object.entries(want)) assert.equal(g.statIcId(k), v, k);
  for (const k of ['속성 이능력 피해 증강', '치명 확률, 치명 피해', '공격력 증가', '', null, 'constructor']) assert.equal(g.statIcId(k), '', String(k));
});

test('그림 파일(능력치 7 + 통용·정신·치료 3 + 속성 6)이 character-site/assets 에 NTE_img_StatIcon_<이름>.webp 로 있다', () => {
  const g = load();
  for (const id of [...Object.values(IDS), ...Object.values(EL)]) {
    const f = g.ASSET_FILE[id]; assert.match(f, /^NTE_img_StatIcon_.+\.webp$/, id);
    assert.ok(existsSync(new URL('../../character-site/assets/' + f, import.meta.url)), f);
  }
});

test('그림 주소: 정적 사이트는 assets/NTE_img_StatIcon_<이름>.webp, 아티팩트는 /_blob/<id>', () => {
  assert.match(load({ isStaticMode: true }).statIcHtml('치명 피해'), /src="assets\/NTE_img_StatIcon_치명-피해\.webp"/);
  assert.match(load({ isStaticMode: false }).statIcHtml('치명 피해'), new RegExp('src="/_blob/' + IDS.critdmg + '"'));
  assert.match(load().statIcHtml('치명 피해'), new RegExp('src="/_blob/' + IDS.critdmg + '"'), 'isStaticMode 가 없으면 아티팩트 쪽');
  assert.equal(load().statIcHtml('알 수 없는 이름'), '');
});

test('육성 탭 콘솔 스탯 추천: 아이콘이 있는 줄은 검은 동그라미 라벨(.st-b) 안에 아이콘, 모르는 이름·준비 중 칸은 마름모 라벨(<i>)', () => {
  const g = load();
  const h = g.matsHtml({ id: 'p14', name: '민트', growth: { console: { main: ['령속성 이능력 피해 증강', '치명 피해'], sub: ['치명 확률', '공격력%', '통용 피해 증강', '치료 보너스', '이름 모를 스탯'] } } });
  const p = h.split('data-gwp="console"')[1];
  const badge = id => '<span class="st-b" aria-hidden="true"><img class="st-ic" src="/_blob/' + id + '" alt="" width="20" height="20" decoding="async"></span>';
  assert.ok(p.includes('<li>' + badge(IDS.critdmg) + '치명 피해</li>'));
  assert.ok(p.includes('<li>' + badge(IDS.crit) + '치명 확률</li>'));
  assert.ok(p.includes('<li>' + badge(IDS.atk) + '공격력%</li>'));
  assert.ok(p.includes('<li>' + badge(EL.ryeong) + '령속성 이능력 피해 증강</li>'));
  assert.ok(p.includes('<li>' + badge(IDS.gen) + '통용 피해 증강</li>'));
  assert.ok(p.includes('<li>' + badge(IDS.heal) + '치료 보너스</li>'));
  assert.ok(p.includes('<li><i aria-hidden="true"></i>이름 모를 스탯</li>'), '아이콘을 모르는 이름은 마름모 라벨');
  const e = g.matsHtml({ id: 'p25', name: '우미츠키', growth: { skill: { mats: [[{}]] } } }).split('data-gwp="console"')[1];
  assert.equal((e.match(/<li class="ph"><i aria-hidden="true"><\/i>준비 중<\/li>/g) || []).length, 4 + 6, '자료가 없으면 준비 중 칸은 아이콘 없이 마름모 라벨');
});

test('조각·빌드 목록: 스크립트는 growth.js 보다 앞, CSS 가 있다', () => {
  const m = JSON.parse(rd('../manifest.json')).parts;
  assert.ok(m.includes('src/shared/stat-icons.js') && m.includes('src/shared/styles/stat-icons.css'));
  assert.ok(m.indexOf('src/shared/stat-icons.js') < m.indexOf('src/features/growth/growth.js'));
  assert.ok(m.indexOf('src/shared/styles/stat-icons.css') > m.indexOf('src/features/growth/growth.css'), '육성 탭 CSS 뒤에 와야 덮어써요');
});

test('실제 데이터의 콘솔 추천: 모든 스탯에 아이콘이 있고, 앨리·니샤의 추천 조각은 콘솔 판 20칸을 꼭 맞게 채운다', () => {
  const g = load(), chars = JSON.parse(readFileSync(new URL('../../character-site/data/characters.json', import.meta.url), 'utf8'));
  for (const [id, c] of Object.entries(chars)) {
    const k = c.growth && c.growth.console; if (!k) continue;
    for (const t of [...k.main, ...k.sub]) assert.ok(g.statIcId(t), `${c.name}: ${t}`);
    const [coin, ...ps] = k.rec.imgs.map(u => g.ASSET_FILE[u.replace('/_blob/', '')]);
    assert.equal(coin, 'NTE_img_ConsoleCoin_' + /「(.+)」/.exec(k.rec.name)[1].replace(/:/g, '').replace(/ /g, '-') + '.webp', c.name);
    if (id === 'p26' || id === 'p27') assert.equal(ps.reduce((n, f) => n + Number(/ConsolePiece_(\d)칸/.exec(f)[1]), 0), 20, c.name);
  }
  assert.ok(chars.p27.growth.console.main.includes('정신 피해 증강') && chars.p27.growth.console.main.includes('혼속성 이능력 피해 증강'));
});
