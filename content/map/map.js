// NAPS 지도(#NAPS)에 나오는 자료예요. 그리는 코드는 apps/web/src/features/map/map.js 에 있고, 여기 적은 대로만 보여 줘요.
//  - maps  : 지도 한 장마다 { id, name, art, pins }. art 는 그림 이름(apps/web/src/shared/assets/map-art.js 의 NM_ART 키)이에요.
//            그림이 아직 없으면 「지도 이미지를 준비하고 있어요」 화면이 나와요. 지도가 둘 이상이면 위에 탭이 생겨요.
//  - pins  : 지도 위의 장소 { id(겹치지 않게), x, y, c(분류 id, 선택), n(이름), d(설명, 선택) }.
//            x · y 는 그림 맨 왼쪽 위가 0, 맨 오른쪽 아래가 100 인 퍼센트(%) 좌표라서 그림 크기를 바꿔도 핀 자리가 그대로예요.
//            좌표는 관리자(?admin)로 열면 지도 위에 생기는 「좌표 찍기」 단추로 알아낼 수 있어요.
//  - cats  : 장소 분류 { id, n(이름), c(색 '#rrggbb') }. 핀이 있을 때만 위쪽에 분류 단추로 나와요.
// 고친 뒤: 빌드 → 아티팩트 재게시(content/README.md).
window.NTE_MAP = {
  cats: [],
  maps: [
    { id: 'main', name: '지도', art: 'main', pins: [] }
  ]
};
