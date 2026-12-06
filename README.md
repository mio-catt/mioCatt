# mioCatt · 이환(NTE) 캐릭터 정보 홈페이지

## 어디가 '진짜' 페이지인가요?
- **공개 주소: https://mio-catt.github.io/mioCatt/character-site/** (Pages 가 저장소 루트를 게시해서 `/character-site/` 까지 붙여야 최신 페이지가 열려요. 저장소 이름의 대소문자도 맞춰야 해요. 루트 `/mioCatt/` 는 예전 버전(레거시)이에요)
- **대표 페이지: `character-site/index.html`** (한 파일로 된 최신 페이지이고, **`apps/web` 의 조각을 `node tools/deploy/build.mjs` 로 조립한 생성물**이라 직접 고치지 않아요). 데이터는 `character-site/data/characters.json` 을 읽어요.
- 저장소 루트의 `index.html`·`data.js`·`icons.js`·`style.css` 와 `character-site/site/` 는 **예전 버전(레거시)** 이라 더 이상 갱신하지 않아요. 일부 이미지 경로가 맞지 않을 수 있습니다.
- Claude 아티팩트로 게시된 같은 페이지는 아티팩트 DB 를 쓰고, GitHub Pages 는 `characters.json` 을 읽어요. 기능은 같고, 데이터 출처만 달라요.

## 폴더 구조 (이슈 #2 의 8번 제안을 현재 배포 방식에 맞게 적용)
```
apps/web/        페이지 조각(src/app·features·shared)과 조립 순서(manifest.json)  ← 화면 코드는 여기서 고쳐요
apps/worker/     댓글·파티 서버(Cloudflare Worker): src/worker.js, wrangler.toml, README
content/         사람이 고치는 콘텐츠: 캘린더 일정·배너·공식 일러스트 목록 (README 참고)
contracts/       화면·서버·도구가 같이 지키는, 확정된 형식(스키마·API 설명)
tools/           backup/ deploy/(빌드·카탈로그 검사) sync/(영상 동기화) migrate/(예전 파티 글 슬롯 정보 채우기) media/
tests/           tools/(Python) worker/(Node) — 한꺼번에 돌리는 법은 아래
docs/            architecture.md(구조·의존 방향·이전 순서), as-is-architecture.md(현재 구조·공개 진입점·논리 ERD), to-be-architecture.md(제안 구조 반영 현황·모듈 책임·데이터 흐름), d1-evaluation.md(D1 검토), data-model.md, data-flow.md, issue-2-status.md
character-site/  최신 페이지 폴더(Pages 는 저장소 루트를 게시하므로 주소에 /character-site/ 가 붙어요): 생성된 index.html + data/ art/ assets/ (이유는 docs/architecture.md)
```
화면을 고치는 순서: `apps/web`(또는 `content`) 수정 → `node tools/deploy/build.mjs` → 테스트 → 커밋(생성된 `character-site/index.html` 도 함께) → 아티팩트 재게시. 푸시하면 CI 가 "생성물이 조각과 같은지" 도 확인해요.

## 로컬에서 보기
```bash
cd character-site
python3 -m http.server 8128      # 브라우저에서 http://localhost:8128/index.html
```
`file://` 로 열면 `data/characters.json` 을 읽지 못하니 꼭 위처럼 간단한 서버로 여세요. 주소 뒤 `#character-p01`, `#party`, `#calendar` 같은 해시로 화면을 직접 열 수 있어요.

## 데이터 수정
- 캐릭터 정보: `character-site/data/characters.json` (캐릭터 ID → 정보). 육성(`growth`) 항목의 형식은 `apps/web/src/features/growth/growth.js` 안 `데이터(선택): growth = {` 주석에 있어요.
- 수정한 뒤에는 `python3 tools/deploy/catalog_check.py character-site/data/characters.json` 로 형식을 확인하세요(푸시하면 자동으로도 확인돼요).

## 자동화
| 무엇 | 어디 | 비고 |
|---|---|---|
| 공식 유튜브 새 영상 자동 반영 | `.github/workflows/sync-youtube.yml`, `tools/sync/sync_youtube.py` | 15분마다. 수동 실행은 기본이 **미리보기**(저장소를 바꾸지 않음). "실제로 반영"을 켜야 커밋해요. 실행 요약에 상태(unchanged/changed/feed_error/…)가 남아요 |
| 데이터·도구 검증 | `.github/workflows/validate.yml` | 카탈로그 형식, 영상 동기화, 백업 도구, Worker 테스트 |
| 댓글·파티 게시판 | `apps/worker/` | Cloudflare Worker. 배포·설정은 그 폴더의 README |
| 백업 암호화/복원 | `tools/backup/backup_crypto.py` | 아래 '백업' 참고 |

## 테스트 한꺼번에 돌리기
```bash
node tools/deploy/build.mjs --check           # 생성된 페이지가 조각과 같은지
python3 tools/deploy/model_check.py           # 카탈로그 관계·일관성(미디어·캘린더·육성·참조)
python3 tests/tools/test_contracts.py
python3 tests/tools/test_model_check.py
python3 tests/tools/test_sync_youtube.py
python3 tests/tools/test_backup_crypto.py     # cryptography 패키지 필요
node --test tests/worker/*.test.mjs                        # 댓글 Worker·새 API·D1 제안 스키마(node:sqlite 를 쓰므로 Node 22.13 이상)
node --test tests/web/*.test.mjs tests/tools/*.test.mjs   # 파티 매칭·계산 로직·카탈로그 읽기·카탈로그 생성
node tools/deploy/build_catalog.mjs --check   # 목록·상세(읽기 계약)가 정본과 같은지
node tools/migrate/d1_dryrun.mjs <comments 폴더>   # (선택) 실제 저장 데이터를 메모리 DB 로 옮겨 원본과 대조 — 운영 저장소는 건드리지 않아요
```

## 백업과 복원
`character-site/data/characters.json.enc` 는 카탈로그의 암호화 사본이에요(AES-256-GCM, PBKDF2). 비밀번호는 **저장소·파일·채팅에 적지 말고** 환경변수 `BACKUP_PASSPHRASE` 로만 넘기세요.
```bash
# 복원 연습(운영 파일이 아닌 다른 경로에!): 복호화·검증이 끝난 뒤에만 파일을 만들고, 실패하면 아무것도 바꾸지 않아요
BACKUP_PASSPHRASE=… python3 tools/backup/backup_crypto.py dec character-site/data/characters.json.enc /tmp/restored.json
# 쓰지 않고 검증만
BACKUP_PASSPHRASE=… python3 tools/backup/backup_crypto.py verify character-site/data/characters.json.enc
```
새로 만든 백업에는 원본 커밋·생성 시각·캐릭터/영상 수·체크섬이 같이 기록돼요. 영상 자동 반영은 평문(`characters.json`)만 갱신하므로, 백업은 필요할 때 다시 만들어 주세요(`enc`). 비밀번호를 잃어버리면 이 사본은 열 수 없어요.

## 알려진 한계 · 앞으로 할 일
이슈 #2 의 항목 중 큰 구조 변경(카탈로그/커뮤니티 데이터 모델 재설계, 새 API, 접근성 전반, 미디어 플레이어 개편, 변환 도구 보강 등)은 아직 하지 않았어요. 반영한 것과 남긴 것의 목록은 `docs/issue-2-status.md` 에 있어요.
