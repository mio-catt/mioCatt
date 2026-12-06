#!/usr/bin/env node
// 캐릭터 카탈로그의 '읽기 계약'(이슈 §5.1)을 만들어요: 목록 1개 + 캐릭터별 상세 파일, 모두 같은 리비전.
//   data/characters.json (사람과 봇이 고치는 정본)  →  data/catalog/index.json , data/catalog/<id>.json
// 리비전 = 정본 전체의 내용 해시(키 순서와 무관). 목록과 모든 상세 파일에 같은 값이 적혀서, 읽는 쪽이 서로 다른 시점의 조각을 섞어 쓰지 않았는지 확인할 수 있어요.
//   node tools/deploy/build_catalog.mjs            만들기(바뀐 게 없으면 파일을 건드리지 않음)
//   node tools/deploy/build_catalog.mjs --check    정본과 맞는지만 확인(다르면 종료 코드 1)
import { readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const SRC = join(ROOT, 'character-site', 'data', 'characters.json');
export const OUT = join(ROOT, 'character-site', 'data', 'catalog');
export const SCHEMA = 1;
// 목록 응답: 이름 · 이미지 참조 · 필터 값 · 출시 버전 · 표시 순서(+ 카드 자르기 값). 상세는 이 필드를 포함한 전체 문서예요.
export const LIST_FIELDS = ['name', 'nameAlt', 'nameJp', 'nameCn', 'image', 'listImage', 'imageFile', 'cardX', 'cardY', 'cardZoom',
  'element', 'ark', 'ability', 'positions', 'affiliation', 'version', 'order'];

const canon = v => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, canon(v[k])])) : v;
export const revisionOf = data => createHash('sha256').update(JSON.stringify(canon(data))).digest('hex').slice(0, 16);

const ordered = data => Object.keys(data).sort((a, b) => ((data[a].order || 0) - (data[b].order || 0)) || (a < b ? -1 : 1));

export function buildFiles(data) { // → { '파일명': 내용 문자열 }
  const revision = revisionOf(data), ids = ordered(data), files = {};
  const items = ids.map(id => { const it = { id }; for (const k of LIST_FIELDS) if (data[id][k] !== undefined) it[k] = data[id][k]; return it; });
  files['index.json'] = '{"schema":' + SCHEMA + ',"revision":"' + revision + '","count":' + ids.length + ',"items":[\n' + items.map(x => JSON.stringify(x)).join(',\n') + '\n]}\n';
  for (const id of ids) files[id + '.json'] = JSON.stringify({ schema: SCHEMA, revision, id, data: data[id] }) + '\n';
  return files;
}

export function problems(data, dir = OUT) { // 정본과 만들어진 파일이 다른 곳 목록
  const want = buildFiles(data), out = [], have = existsSync(dir) ? readdirSync(dir).filter(f => f.endsWith('.json')) : [];
  for (const [f, text] of Object.entries(want)) {
    if (!have.includes(f)) { out.push(f + ': 없어요'); continue; }
    if (readFileSync(join(dir, f), 'utf8') !== text) out.push(f + ': 정본과 달라요');
  }
  for (const f of have) if (!(f in want)) out.push(f + ': 정본에 없는 캐릭터 파일이에요');
  return out;
}

function write(data, dir = OUT) {
  const want = buildFiles(data); mkdirSync(dir, { recursive: true });
  let changed = 0;
  for (const f of existsSync(dir) ? readdirSync(dir) : []) if (f.endsWith('.json') && !(f in want)) { rmSync(join(dir, f)); changed++; }
  for (const [f, text] of Object.entries(want)) if (!existsSync(join(dir, f)) || readFileSync(join(dir, f), 'utf8') !== text) { writeFileSync(join(dir, f), text); changed++; }
  return changed;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const data = JSON.parse(readFileSync(SRC, 'utf8'));
  if (!data || typeof data !== 'object' || Array.isArray(data) || !Object.keys(data).length) { console.error('카탈로그 형식 오류'); process.exit(2); }
  if (process.argv.includes('--check')) {
    const p = problems(data); if (p.length) { console.error('카탈로그 읽기 계약이 정본과 맞지 않아요(node tools/deploy/build_catalog.mjs 로 다시 만드세요):\n' + p.slice(0, 20).join('\n')); process.exit(1); }
    console.log('정상: 목록·상세 ' + Object.keys(data).length + '개가 정본(리비전 ' + revisionOf(data) + ')과 같아요');
  } else { const n = write(data); console.log(n ? '만듦: ' + n + '개 파일 갱신, 리비전 ' + revisionOf(data) : '바뀐 게 없어요(리비전 ' + revisionOf(data) + ')'); }
}
