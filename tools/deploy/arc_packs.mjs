#!/usr/bin/env node
// 아티팩트용 도감 묶음 만들기(외부 패키지 없음).
// 홈페이지는 character-site/assets/archive/ 의 그림을 낱개로 읽지만, 아티팩트에는 파일 2,200여 개를 올리기 어려워서
// 그림을 묶음 JSON(파일 이름 → base64)으로 만들고, 도감 자료의 각 항목에 묶음 번호 p 를 붙여요.
// 읽는 쪽은 apps/web/src/shared/arc-images.js 예요. 산출물(dist/artifact-data/)은 저장소에 올리지 않아요.
//   node tools/deploy/arc_packs.mjs     dist/artifact-data/item-gallery.json 과 dist/artifact-data/arc/<번호>.json 을 만들어요
// 도감이나 인연 선물·보상이 바뀌었을 때만 다시 만들어 아티팩트에 data/ 아래로 올리면 돼요.
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = p => readFileSync(join(root, p), 'utf8');

// 인연 탭(선물·보상)에서 쓰는 그림을 앞 묶음에 모아요. 도감 순서대로만 묶으면 탭 하나를 여는 데 묶음을 수십 개 받아야 해서요.
// 이름 → 그림 찾기는 화면과 똑같아야 하므로 bond.js 의 함수를 그대로 써요.
export function bondFiles(items, chars) {
  const bond = read('apps/web/src/features/characters/bond.js');
  const from = bond.indexOf('function bnArcNames('), to = bond.indexOf('function bnGiftDataReady(');
  if (from < 0 || to < from) throw new Error('bond.js 에서 그림 찾기 함수를 찾지 못했어요.');
  const scope = vm.createContext({ ARC_DATA: items });
  vm.runInContext(bond.slice(from, to), scope);
  const used = new Map(); // 파일 이름 → 쓰는 캐릭터 수(여럿이 쓰는 그림부터, 그다음은 캐릭터 순서)
  for (const c of Object.values(chars)) {
    const names = [...(c.bondGifts || []).map(g => g.name), ...(c.bondRewards || []).flatMap(r => r.items || [])];
    const fns = new Set(names.map(n => scope.bnGiftLookup(n)?.fn).filter(Boolean));
    for (const fn of fns) used.set(fn, (used.get(fn) || 0) + 1);
  }
  const all = [...used.keys()];
  return [...all.filter(fn => used.get(fn) > 3), ...all.filter(fn => used.get(fn) <= 3)];
}

export function planPacks(items, chars, { bondSize = 60, size = 110 } = {}) {
  const first = bondFiles(items, chars), seen = new Set(first), rest = [];
  for (const it of items) if (!seen.has(it.fn)) { seen.add(it.fn); rest.push(it.fn); }
  const packs = [];
  for (const [list, n] of [[first, bondSize], [rest, size]]) for (let i = 0; i < list.length; i += n) packs.push(list.slice(i, i + n));
  const no = new Map(packs.flatMap((list, i) => list.map(fn => [fn, i + 1])));
  return { packs, items: items.map(it => ({ ...it, p: no.get(it.fn) })) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const plan = planPacks(JSON.parse(read('character-site/data/item-gallery.json')), JSON.parse(read('character-site/data/characters.json')));
  const out = join(root, 'dist', 'artifact-data');
  rmSync(join(out, 'arc'), { recursive: true, force: true }); mkdirSync(join(out, 'arc'), { recursive: true });
  writeFileSync(join(out, 'item-gallery.json'), JSON.stringify(plan.items));
  let total = 0, max = 0;
  plan.packs.forEach((list, i) => {
    const text = JSON.stringify(Object.fromEntries(list.map(fn => [fn, readFileSync(join(root, 'character-site/assets/archive', fn)).toString('base64')])));
    writeFileSync(join(out, 'arc', (i + 1) + '.json'), text); total += text.length; max = Math.max(max, text.length);
  });
  console.log('만듦: dist/artifact-data — 도감 ' + plan.items.length + '항목, 그림 묶음 ' + plan.packs.length + '개 (' + (total / 1048576).toFixed(1) + 'MB, 가장 큰 묶음 ' + (max / 1048576).toFixed(2) + 'MB)');
}
