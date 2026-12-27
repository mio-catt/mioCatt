// 능력치 이름 → 아이콘(게임 화면의 흰색 그림). 육성 탭 콘솔 '스탯 추천' 줄에서 이름 앞 검은 동그라미 라벨 안에 넣어요.
// 그림 파일: 정적 사이트는 assets/NTE_img_StatIcon_<이름>.webp(shared/asset-names.js 의 이름표), 아티팩트는 /_blob/<id> (데이터가 아니라 코드 쪽 그림이라 두 주소를 assetUrl 이 골라요).
// 아이콘이 없는 이름은 빈 문자열을 돌려줘서 호출한 쪽이 기존 모양(마름모)을 그대로 써요.
var STAT_IC = {
  '공격력': '6a6721b7cacf0e008b36f7504f9e8dba',
  '치명 확률': '97bb26bea1421bb19d1f39b757a56edc',
  '치명 피해': '81c2bd38e880830650d2dbb0f284bf1c',
  'HP': 'a78cbd740aaaf1dd5533d2bd061d2e14',
  '방어력': '9a21f1365faabca1365a8ffd5e8630af',
  '붕괴 강도': '93010a2b262172253326beb9b298ab4d',
  '에너지 충전 효율': '92ec76b6b1e8e77d8d6186300d854466',
  '정신 피해 증강': '532cf56866b6b81b36f1ea7f85b2188b',   // Icon_attri_hurt_mind — 게임 콘솔 육성 화면(니샤)에서 확인
  '통용 피해 증강': 'a923afb896b063d64c6fe720e170409f',   // 삼각형 — 게임 화면(니샤)을 보고 같은 규격(128px)으로 그린 그림
  '치료 보너스': 'd2f8721595b41429729b8a4e0396fc54',       // Icon_HealUp
  // 속성 이능력 피해 증강(Icon_DamageUp_*): 속성 아이콘(element-icons.js)의 모양·색과 맞춰 짝지었어요 — 암=초승달(black) · 령=물방울(ching) · 혼=불꽃(bule) · 주=나침반(red) · 상=별(yellow) · 빛=태양(white)
  '암속성 이능력 피해 증강': '8d1269dc708fd8112af5c61b56ef568b',
  '령속성 이능력 피해 증강': '63a15c50d8c144a227831382667a3a71',
  '혼속성 이능력 피해 증강': 'a2ed9b0784408ee50d305c4c586a8b84',
  '주속성 이능력 피해 증강': '1a516305a0206b0be05edf358567950a',
  '상속성 이능력 피해 증강': 'ffb81c3a26cd88ce7b410a158d8688e1',
  '빛속성 이능력 피해 증강': '44eaabf66ba6d8504101db9457bb2889'
};
function statIcId(label) {   // '공격력%' · 'HP%' 처럼 끝의 %는 떼고 찾아요
  var k = String(label == null ? '' : label).replace(/\s+/g, ' ').replace(/\s*%$/, '').trim();
  return Object.prototype.hasOwnProperty.call(STAT_IC, k) ? STAT_IC[k] : '';
}
function statIcHtml(label) {
  var id = statIcId(label); if (!id) return '';
  return '<img class="st-ic" src="' + (typeof assetUrl === 'function' ? assetUrl(id) : '/_blob/' + id) + '" alt="" width="20" height="20" decoding="async">';
}
