// tools/deploy/build_catalog.mjs 시험 — 목록·상세가 같은 리비전에서 만들어지고, 어긋나면 잡히는지(이슈 §5.1).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, rmSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildFiles, problems, revisionOf, LIST_FIELDS, SRC, OUT } from '../../tools/deploy/build_catalog.mjs';

const data = () => ({
  p02: { name: '둘', order: 2, element: '빛', version: '1.0', skills: { a: 1, b: [1, 2] }, voiceLines: { x: 'secret detail' } },
  p01: { name: '하나', order: 1, element: '어둠', version: '최초 출시', image: '/_blob/aa', positions: ['메인 딜러'], skills: { z: 0 } },
});
const write = (dir, files) => { for (const [f, t] of Object.entries(files)) writeFileSync(join(dir, f), t); };

test('목록은 표시 순서대로, 필요한 필드만. 상세에는 전체 문서', () => {
  const f = buildFiles(data()), idx = JSON.parse(f['index.json']);
  assert.deepEqual(idx.items.map(x => x.id), ['p01', 'p02']);
  assert.equal(idx.count, 2); assert.equal(idx.schema, 1);
  for (const it of idx.items) for (const k of Object.keys(it)) assert.ok(k === 'id' || LIST_FIELDS.includes(k), k + ' 는 목록 필드가 아니에요');
  assert.ok(!f['index.json'].includes('secret detail') && !f['index.json'].includes('skills'), '상세 내용은 목록에 없어야 해요');
  const d = JSON.parse(f['p02.json']); assert.equal(d.id, 'p02'); assert.equal(d.data.voiceLines.x, 'secret detail');
});

test('목록과 모든 상세 파일이 같은 리비전을 갖는다', () => {
  const f = buildFiles(data()), rev = JSON.parse(f['index.json']).revision;
  assert.match(rev, /^[0-9a-f]{16}$/);
  for (const [name, t] of Object.entries(f)) assert.equal(JSON.parse(t).revision, rev, name);
});

test('리비전은 내용이 같으면 같고(키 순서 무관), 어느 한 글자라도 바뀌면 달라진다', () => {
  const a = data(), b = JSON.parse(JSON.stringify(data()));
  assert.equal(revisionOf(a), revisionOf(Object.fromEntries(Object.entries(b).reverse().map(([k, v]) => [k, Object.fromEntries(Object.entries(v).reverse())]))));
  const c = data(); c.p02.voiceLines.x = 'secret detaiL'; assert.notEqual(revisionOf(a), revisionOf(c));
  const d = data(); d.p01.order = 3; assert.notEqual(revisionOf(a), revisionOf(d));
});

test('정본과 어긋난 파일(낡음·없음·남는 파일·리비전 섞임)을 모두 잡는다', () => {
  const dir = mkdtempSync(join(tmpdir(), 'cat-')); try {
    const d = data(); write(dir, buildFiles(d)); assert.deepEqual(problems(d, dir), []);
    const d2 = data(); d2.p01.name = '바뀜';
    assert.deepEqual(problems(d2, dir).sort(), ['index.json: 정본과 달라요', 'p01.json: 정본과 달라요', 'p02.json: 정본과 달라요']);   // 정본이 바뀌었는데 만들지 않음(리비전이 모든 파일에 적혀서 전부 달라져요)
    rmSync(join(dir, 'p02.json')); assert.ok(problems(d, dir).includes('p02.json: 없어요'));
    write(dir, buildFiles(d)); writeFileSync(join(dir, 'p99.json'), '{}'); assert.ok(problems(d, dir).some(x => x.startsWith('p99.json')));
    rmSync(join(dir, 'p99.json'));
    // 목록은 새 리비전, 상세 하나는 옛 리비전(서로 다른 시점의 조각)
    const old = buildFiles(d2), cur = buildFiles(d); write(dir, { ...cur, 'p01.json': old['p01.json'] });
    assert.deepEqual(problems(d, dir), ['p01.json: 정본과 달라요']);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('실제 카탈로그: 만들어 둔 목록·상세가 정본과 같고 전부 있다', { skip: process.env.SKIP_CATALOG_SYNC_TEST ? '푸시에서는 catalog-build 워크플로가 뒤따라 다시 만들어요' : false }, () => {
  const real = JSON.parse(readFileSync(SRC, 'utf8'));
  assert.deepEqual(problems(real, OUT), []);
  const idx = JSON.parse(readFileSync(join(OUT, 'index.json'), 'utf8'));
  assert.equal(idx.count, Object.keys(real).length); assert.equal(readdirSync(OUT).length, idx.count + 1);
  for (const id of Object.keys(real)) assert.equal(JSON.parse(readFileSync(join(OUT, id + '.json'), 'utf8')).revision, idx.revision);
});
