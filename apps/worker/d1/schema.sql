-- 커뮤니티(댓글·파티) 저장소를 Cloudflare D1 로 옮길 경우의 '제안 스키마'(이슈 #2 의 4·6번). 아직 어떤 D1 에도 적용하지 않았어요.
-- 시험: tests/worker/d1-schema.test.mjs (node:sqlite 로 같은 SQLite 규칙을 확인). D1 에서의 확인 항목은 docs/d1-evaluation.md.
--
-- 이 스키마가 '데이터베이스가 직접' 지키는 규칙 (CHECK / FOREIGN KEY / UNIQUE)
--   · 글 ID = '<게시판>.<작업키>', 한 게시판 안에서 작업키 유일(같은 작업키 재전송이 중복 글을 만들지 않음의 바탕)
--   · 답글의 부모는 같은 게시판의 최상위 글(한 단계만). 답글이 달린 글은 행을 지울 수 없음(삭제 표시로만 남김)
--   · 파티 글은 'party' 게시판의 최상위 글에만 붙고, 슬롯 1~4, 슬롯당 후보 1~4(순서 1~4), 돌파 0~6, 한 슬롯 안 같은 후보 중복 금지
--   · 투표는 (글, 투표자) 당 한 건, 값은 up/down 뿐
-- 쓰기 문장이 지키는 규칙(스키마로는 표현할 수 없는 것)은 apps/worker/d1/statements.mjs 에 있어요
--   · 내 글에 투표 금지, 삭제된 글에 투표 금지, 수정은 조회 당시 rev 와 같을 때만, 글쓴이만 수정·삭제
--   · '슬롯이 하나도 없는 파티 글' 같은 빠짐은 integrity 검사 질의(statements.mjs 의 INTEGRITY)로 찾아요
-- 이식성: 트리거·STRICT·named 파라미터는 쓰지 않았어요(D1 에서 확인되지 않은 기능에 기대지 않으려고). 파라미터는 ?1 ?2 … 형식.

CREATE TABLE schema_meta (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
INSERT INTO schema_meta (key, value) VALUES ('schema_version', '1');

-- 글(최상위 댓글·답글·파티 글 공통). 본문은 브라우저가 암호화한 iv·data 그대로(서버는 읽지 못해요)
CREATE TABLE posts (
  id           TEXT    PRIMARY KEY,                    -- '<게시판>.<작업키>' (예: p18.k3x9…, party.mx7v…)
  board_id     TEXT    NOT NULL CHECK (length(board_id) BETWEEN 1 AND 40 AND board_id NOT GLOB '*[^A-Za-z0-9_-]*'),
  work_key     TEXT    NOT NULL CHECK (length(work_key) BETWEEN 1 AND 40 AND work_key NOT GLOB '*[^A-Za-z0-9]*'),
  depth        INTEGER NOT NULL DEFAULT 0 CHECK (depth IN (0, 1)),     -- 0 최상위, 1 답글
  parent_id    TEXT,
  parent_depth INTEGER,                                 -- 부모가 최상위(0)임을 외래 키로 강제하려는 칸(아래 FK). 최상위 글은 NULL
  author_id    TEXT    NOT NULL CHECK (length(author_id) = 24 AND author_id NOT GLOB '*[^0-9a-f]*'),   -- 브라우저 비밀값의 해시 24자리
  created_at   INTEGER NOT NULL CHECK (typeof(created_at) = 'integer' AND created_at > 0),            -- ms
  edited_at    INTEGER CHECK (edited_at IS NULL OR (typeof(edited_at) = 'integer' AND edited_at > 0)),
  rev          INTEGER NOT NULL DEFAULT 1 CHECK (typeof(rev) = 'integer' AND rev >= 1),
  deleted      INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1)),
  iv           TEXT    NOT NULL,
  data         TEXT    NOT NULL,
  legacy_up    INTEGER NOT NULL DEFAULT 0 CHECK (typeof(legacy_up) = 'integer' AND legacy_up >= 0),     -- 투표자를 알 수 없는 예전 표(축약 번호). 취소할 수 없고 개수로만 보존
  legacy_down  INTEGER NOT NULL DEFAULT 0 CHECK (typeof(legacy_down) = 'integer' AND legacy_down >= 0),
  UNIQUE (board_id, work_key),
  UNIQUE (board_id, id, depth),                         -- 아래 부모 FK 의 대상
  CHECK (id = board_id || '.' || work_key),
  CHECK ((parent_id IS NULL AND parent_depth IS NULL AND depth = 0) OR (parent_id IS NOT NULL AND parent_depth = 0 AND depth = 1)),
  CHECK ((deleted = 1 AND iv = '' AND data = '' AND legacy_up = 0 AND legacy_down = 0)
      OR (deleted = 0 AND length(iv) = 16 AND length(data) BETWEEN 1 AND 8192)),
  -- 부모는 같은 게시판의 최상위 글. ON DELETE 기본값(제한)이라 답글이 있는 글은 지울 수 없어요
  FOREIGN KEY (board_id, parent_id, parent_depth) REFERENCES posts (board_id, id, depth)
);
CREATE INDEX posts_board_new   ON posts (board_id, depth, created_at DESC, id DESC);
CREATE INDEX posts_replies     ON posts (board_id, parent_id, created_at, id) WHERE parent_id IS NOT NULL;
CREATE INDEX posts_author      ON posts (author_id);

-- 파티 글의 평문 검색 정보(현재 Worker 의 pm). 본문(암호문)과 같은 배치(트랜잭션)로만 바뀌어요
CREATE TABLE party_posts (
  post_id  TEXT    PRIMARY KEY,
  board_id TEXT    NOT NULL DEFAULT 'party' CHECK (board_id = 'party'),
  depth    INTEGER NOT NULL DEFAULT 0 CHECK (depth = 0),
  title    TEXT    NOT NULL CHECK (length(title) BETWEEN 1 AND 40),
  FOREIGN KEY (board_id, post_id, depth) REFERENCES posts (board_id, id, depth) ON DELETE CASCADE   -- 'party' 게시판의 최상위 글에만
);

CREATE TABLE party_slots (
  post_id TEXT    NOT NULL,
  slot_no INTEGER NOT NULL CHECK (slot_no BETWEEN 1 AND 4),
  role    TEXT    NOT NULL DEFAULT '' CHECK (length(role) <= 12),
  PRIMARY KEY (post_id, slot_no),
  FOREIGN KEY (post_id) REFERENCES party_posts (post_id) ON DELETE CASCADE
);

CREATE TABLE party_candidates (
  post_id       TEXT    NOT NULL,
  slot_no       INTEGER NOT NULL,
  rank          INTEGER NOT NULL CHECK (rank BETWEEN 1 AND 4),                                   -- 슬롯 안 순서(후보 최대 4)
  character_id  TEXT    NOT NULL CHECK (length(character_id) BETWEEN 1 AND 40 AND character_id NOT GLOB '*[^A-Za-z0-9_-]*'),
  min_awakening INTEGER NOT NULL CHECK (typeof(min_awakening) = 'integer' AND min_awakening BETWEEN 0 AND 6),
  PRIMARY KEY (post_id, slot_no, rank),
  UNIQUE (post_id, slot_no, character_id),                                                       -- 한 슬롯에 같은 후보를 두 번 넣지 못해요
  FOREIGN KEY (post_id, slot_no) REFERENCES party_slots (post_id, slot_no) ON DELETE CASCADE
);
CREATE INDEX party_candidates_char ON party_candidates (character_id, post_id);                -- '이 캐릭터가 들어간 파티' 검색

-- 투표: (글, 투표자) 당 한 건
CREATE TABLE votes (
  post_id    TEXT    NOT NULL,
  voter_id   TEXT    NOT NULL CHECK (length(voter_id) = 24 AND voter_id NOT GLOB '*[^0-9a-f]*'),
  value      TEXT    NOT NULL CHECK (value IN ('up', 'down')),
  created_at INTEGER CHECK (created_at IS NULL OR (typeof(created_at) = 'integer' AND created_at > 0)),   -- 예전 표는 시각이 기록돼 있지 않아 NULL
  PRIMARY KEY (post_id, voter_id),
  FOREIGN KEY (post_id) REFERENCES posts (id) ON DELETE CASCADE
);

-- 배치 중 '조건이 안 맞으면 전체를 되돌리기' 위한 빈 표: 여기에 ok=0 을 넣으면 CHECK 가 실패해 같은 배치의 앞선 쓰기까지 모두 취소돼요(statements.mjs 의 guardStmt)
CREATE TABLE write_guard (
  ok INTEGER NOT NULL CHECK (ok = 1)
);
