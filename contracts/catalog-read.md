# 캐릭터 카탈로그 읽기 계약 (이슈 §5.1)

정본은 `character-site/data/characters.json`(사람과 봇이 고침). 읽는 쪽이 쓰는 **목록 1개 + 캐릭터별 상세 파일**은 정본에서 `tools/deploy/build_catalog.mjs` 로 만들어요 — 사람이 손으로 고치지 않아요.

```
character-site/data/catalog/
  index.json      { schema, revision, count, items:[ 목록 항목… ] }   표시 순서(order, 같으면 id)대로
  <id>.json       { schema, revision, id, data:{ 상세 전체 } }
```

- **목록 항목** = `id` + 이름(`name`, `nameAlt`, `nameJp`, `nameCn`) · 이미지 참조(`image`, `listImage`, `imageFile`, 카드 자르기 `cardX/cardY/cardZoom`) · 필터 값(`element`, `ark`, `ability`, `positions`, `affiliation`) · 출시 버전(`version`) · 표시 순서(`order`). 필드 목록은 코드의 `LIST_FIELDS` 하나뿐이에요. 값이 없는 필드는 빠져요.
- **상세** = 스킬·프로필·음성·아크·콘솔·인연·육성·미디어를 포함한 캐릭터 문서 전체(목록 필드 포함).
- **리비전** = 정본 전체의 내용 해시 16자리(SHA-256, 키 순서와 무관). **목록과 모든 상세 파일에 같은 값**이 적혀요. 캐릭터 하나만 바뀌어도 리비전이 바뀌므로 파일 전부가 새로 만들어져요(한 번에 한 리비전만 존재한다는 뜻).
- 이미지 값은 정본과 같게 `/_blob/<32자리 16진수>` 형태로 남아 있고, 정적 사이트에서는 읽는 쪽이 이름표(`apps/web/src/shared/asset-names.js` 의 `ASSET_FILE`)로 `assets/NTE_img_(사용처)_(이름).webp` 로 바꿔 써요(지금 화면의 `loadStatic` 과 같은 규칙, 이름표에 없는 id 만 옛 `assets/<id>.webp`).

## 읽는 규칙
1. `index.json` 을 먼저 읽는다(`revision` 기억).
2. 상세는 필요할 때 `<id>.json` 을 읽고 **`revision` 이 목록과 같은지 확인**한다. 다르면 배포 도중에 서로 다른 시점의 파일을 읽은 것이므로 `index.json` 부터 다시 읽고(한 번 재시도), 그래도 다르면 오류로 처리한다. 섞어서 쓰지 않는다.
3. 목록에 없는 id 의 상세는 읽지 않는다. 은퇴·삭제된 캐릭터를 가리키는 옛 글은 `contracts/retired-characters.json` 로 해석한다(`docs/data-model.md`).

## 만드는 쪽의 보장 (자동으로 확인돼요)
- `node tools/deploy/build_catalog.mjs --check` — 정본과 파일이 같은지(낡음·없음·정본에 없는 파일·리비전 섞임). PR 마다 실행.
- `characters.json` 이 푸시되면 `catalog-build` 워크플로가 다시 만들어 커밋하고, 영상 자동 반영 봇은 자기 워크플로 안에서 같이 만들어 한 커밋으로 올려요.
- 시험: `tests/tools/catalog-build.test.mjs`(목록 필드, 같은 리비전, 키 순서 무관, 어긋남 감지, 실제 카탈로그 28명).

## 어댑터
- **정적 사이트(GitHub Pages)**: 위 파일을 읽는 게 계약의 원형이에요.
- **아티팩트 환경**: DB 컬렉션 `characters`(문서 id = 캐릭터 id, 내용 = 상세 전체)가 같은 계약의 구현체예요. 목록은 문서에서 `LIST_FIELDS` 만 뽑아 만들고, `onSnapshot` 한 번이 전달하는 문서 묶음이 한 시점이라 같은 리비전 보장은 그 묶음 안에서만 성립해요(문서별로 따로 읽으면 안 돼요).

## 아직 안 한 것
**지금 화면은 이 파일들을 읽지 않고 `characters.json` 한 개(또는 아티팩트 DB 전체)를 한꺼번에 읽어요.** 목록·필터·검색·갤러리·캘린더가 상세 필드(스킬·영상·일러스트 등)를 목록 단계에서 함께 쓰고 있어서, 상세를 필요할 때 읽도록 바꾸려면 그 화면들을 먼저 손봐야 해요. 그때까지 이 파일들은 계약과 검사를 먼저 고정해 두는 용도예요.
