#!/usr/bin/env node
// content/ 안의 조각(전역 변수에 대입하는 코드)에서 검증에 필요한 값만 꺼내 JSON 으로 출력합니다. 페이지 전체를 실행하지 않아요.
//   node tools/deploy/extract_content.mjs        → { calendar: { CALD, CALV, CALT, basis }, illusts: [...] }
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import vm from 'node:vm';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = p => readFileSync(join(root, p), 'utf8');

const cal = read('content/events/calendar-events.js');
const w = { window: {} };
vm.runInNewContext(cal + '\n;this.out={CALD:CALD,CALV:CALV,CALT:CALT}', w);
const basis = /UTC\s*([+-]\d+)/.exec(cal);
const ill = { window: {} };
vm.runInNewContext(read('content/media/global-illusts.js') + '\n;this.out=window.NTE_ILLUSTS', ill);

process.stdout.write(JSON.stringify({ calendar: { ...w.out, basis: basis ? 'UTC' + basis[1] : null }, illusts: ill.out || [] }));
