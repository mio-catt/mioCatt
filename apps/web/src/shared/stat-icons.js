// 능력치 이름 → 아이콘(게임 화면의 흰색 그림). 아크 카드의 '능력치' 줄 · 육성 탭 콘솔 '스탯 추천' 줄에서 이름 앞에 붙여요.
// 그림 파일: 정적 사이트는 assets/<id>.webp, 아티팩트는 /_blob/<id> (데이터가 아니라 코드 쪽 그림이라 두 주소를 여기서 골라요).
// 아이콘이 없는 이름(속성 이능력 피해 증강 · 통용 피해 증강 · 치료 보너스 등)은 빈 문자열을 돌려줘서 호출한 쪽이 기존 모양을 그대로 써요.
var STAT_IC = {
  '공격력': '6a6721b7cacf0e008b36f7504f9e8dba',
  '치명 확률': '97bb26bea1421bb19d1f39b757a56edc',
  '치명 피해': '81c2bd38e880830650d2dbb0f284bf1c',
  'HP': 'a78cbd740aaaf1dd5533d2bd061d2e14',
  '방어력': '9a21f1365faabca1365a8ffd5e8630af',
  '붕괴 강도': '93010a2b262172253326beb9b298ab4d',
  '에너지 충전 효율': '92ec76b6b1e8e77d8d6186300d854466'
};
function statIcId(label) {   // '공격력%' · 'HP%' 처럼 끝의 %는 떼고 찾아요
  var k = String(label == null ? '' : label).replace(/\s+/g, ' ').replace(/\s*%$/, '').trim();
  return Object.prototype.hasOwnProperty.call(STAT_IC, k) ? STAT_IC[k] : '';
}
function statIcHtml(label) {
  var id = statIcId(label); if (!id) return '';
  var st = typeof isStaticMode !== 'undefined' && isStaticMode;
  return '<img class="st-ic" src="' + (st ? 'assets/' + id + '.webp' : '/_blob/' + id) + '" alt="" width="20" height="20" decoding="async">';
}
