#!/usr/bin/env node
// 기능 폴더 사이의 참조(어느 기능이 다른 기능의 함수·변수를 쓰는지)를 표로 보여 줍니다. 조각은 하나의 닫힌 범위(IIFE)로
// 이어 붙기 때문에 지금은 어디서든 이름을 쓸 수 있어요. 이 표는 그 '실제 의존 방향'을 눈으로 확인하는 용도입니다(실패하지 않음).
//   node tools/deploy/deps.mjs
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..'), web = join(root, 'apps', 'web');
const parts = JSON.parse(readFileSync(join(web, 'manifest.json'), 'utf8')).parts.filter(p => p.endsWith('.js'));
const group = p => { const m = /src\/(features|shared|app)\/([^/]+)/.exec(p); return m ? (m[1] === 'features' ? m[2] : m[1]) : p.includes('content') ? 'content' : '기타'; };
const src = parts.map(p => ({ p, g: group(p), t: readFileSync(resolve(web, p), 'utf8') }));
const owner = new Map();
for (const s of src) {
  if (s.g === 'shared') continue; // 이미지 데이터 등: 값만 선언
  for (const m of s.t.matchAll(/^ {2}(?:function|var) ([A-Za-z_$][\w$]*)/gm)) if (!owner.has(m[1]) && m[1].length > 2) owner.set(m[1], s.g);
}
const use = {};
for (const s of src) {
  const body = s.t.replace(/'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"/g, "''");
  for (const [name, g] of owner) {
    if (g === s.g) continue;
    if (new RegExp('(^|[^\\w$.])' + name.replace(/\$/g, '\\$') + '(?![\\w$])').test(body)) { use[s.g + ' → ' + g] = (use[s.g + ' → ' + g] || new Set()).add(name); }
  }
}
for (const k of Object.keys(use).sort()) console.log(k.padEnd(28) + [...use[k]].sort().slice(0, 8).join(', ') + (use[k].size > 8 ? ' 외 ' + (use[k].size - 8) + '개' : ''));
