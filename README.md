# mioCatt · 이환(NTE) 캐릭터 정보 홈페이지

## 어디가 '진짜' 페이지인가요?
- **대표 페이지: `character-site/index.html`** (한 파일로 된 최신 페이지). 데이터는 `character-site/data/characters.json` 을 읽어요.
- 저장소 루트의 `index.html`·`data.js`·`icons.js`·`style.css` 와 `character-site/site/` 는 **예전 버전(레거시)** 이라 더 이상 갱신하지 않아요. 일부 이미지 경로가 맞지 않을 수 있습니다.
- Claude 아티팩트로 게시된 같은 페이지는 아티팩트 DB 를 쓰고, GitHub Pages 는 `characters.json` 을 읽어요. 기능은 같고, 데이터 출처만 달라요.

## 로컬에서 보기
```bash
cd character-site
python3 -m http.server 8128      # 브라우저에서 http://localhost:8128/index.html
```
`file://` 로 열면 `data/characters.json` 을 읽지 못하니 꼭 위처럼 간단한 서버로 여세요. 주소 뒤 `#character-p01`, `#party`, `#calendar` 같은 해시로 화면을 직접 열 수 있어요.

## 데이터 수정
- 캐릭터 정보: `character-site/data/characters.json` (캐릭터 ID → 정보). 육성(`growth`) 항목의 형식은 `index.html` 안 `데이터(선택): growth = {` 주석에 있어요.
- 수정한 뒤에는 `python3 character-site/tools/catalog_check.py character-site/data/characters.json` 로 형식을 확인하세요(푸시하면 자동으로도 확인돼요).

## 자동화
| 무엇 | 어디 | 비고 |
|---|---|---|
| 공식 유튜브 새 영상 자동 반영 | `.github/workflows/sync-youtube.yml`, `character-site/tools/sync_youtube.py` | 15분마다. 수동 실행은 기본이 **미리보기**(저장소를 바꾸지 않음). "실제로 반영"을 켜야 커밋해요. 실행 요약에 상태(unchanged/changed/feed_error/…)가 남아요 |
| 데이터·도구 검증 | `.github/workflows/validate.yml` | 카탈로그 형식, 영상 동기화, 백업 도구, Worker 테스트 |
| 댓글·파티 게시판 | `character-site/tools/comments-worker/` | Cloudflare Worker. 배포·설정은 그 폴더의 README |
| 백업 암호화/복원 | `character-site/tools/backup_crypto.py` | 아래 '백업' 참고 |

## 테스트 한꺼번에 돌리기
```bash
python3 character-site/tools/test_sync_youtube.py
python3 character-site/tools/test_backup_crypto.py     # cryptography 패키지 필요
node --test character-site/tools/comments-worker/worker.test.mjs
```

## 백업과 복원
`character-site/data/characters.json.enc` 는 카탈로그의 암호화 사본이에요(AES-256-GCM, PBKDF2). 비밀번호는 **저장소·파일·채팅에 적지 말고** 환경변수 `BACKUP_PASSPHRASE` 로만 넘기세요.
```bash
# 복원 연습(운영 파일이 아닌 다른 경로에!): 복호화·검증이 끝난 뒤에만 파일을 만들고, 실패하면 아무것도 바꾸지 않아요
BACKUP_PASSPHRASE=… python3 character-site/tools/backup_crypto.py dec character-site/data/characters.json.enc /tmp/restored.json
# 쓰지 않고 검증만
BACKUP_PASSPHRASE=… python3 character-site/tools/backup_crypto.py verify character-site/data/characters.json.enc
```
새로 만든 백업에는 원본 커밋·생성 시각·캐릭터/영상 수·체크섬이 같이 기록돼요. 영상 자동 반영은 평문(`characters.json`)만 갱신하므로, 백업은 필요할 때 다시 만들어 주세요(`enc`). 비밀번호를 잃어버리면 이 사본은 열 수 없어요.

## 알려진 한계 · 앞으로 할 일
이슈 #2 의 항목 중 큰 구조 변경(단일 HTML 분리, 카탈로그/커뮤니티 데이터 모델 재설계, 새 API, 접근성 전반, 미디어 플레이어 개편, 변환 도구 보강 등)은 아직 하지 않았어요. 반영한 것과 남긴 것의 목록은 `docs/issue-2-status.md` 에 있어요.
