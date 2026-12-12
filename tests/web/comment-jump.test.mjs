// 상세 맨 위 '후기 남기기' 버튼(#cm-jump) — 맨 아래 코멘트 칸(#cmtbox)으로 바로 내려가고, 글을 쓸 수 있으면 입력창에 커서를 둬요.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const rd = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const UI = rd('apps/web/src/features/comments/ui.js'), HTML = rd('apps/web/src/app/main.html'), CSS = rd('apps/web/src/features/comments/comments.css');

function load({ reduced = false, taHere = true, boxHidden = false } = {}) {
  const calls = [], listeners = {};
  const box = { hidden: boxHidden, listeners: {}, addEventListener(t, f) { this.listeners[t] = f; }, getAttribute: () => '', setAttribute() {}, scrollIntoView(o) { calls.push(['scroll', o]); }, removeAttribute() {}, set innerHTML(v) {}, get innerHTML() { return ''; } };
  const jump = { hidden: true, addEventListener(t, f) { listeners[t] = f; } }, jn = { textContent: '' };
  const ta = { focus(o) { calls.push(['focus', o]); } };
  const els = { cmtbox: box, 'cm-jump': jump, 'cm-jump-n': jn, 'cm-ta': taHere ? ta : null };
  const ctx = { $: id => els[id] || null, window: { matchMedia: () => ({ matches: reduced }) }, matchMedia: () => ({ matches: reduced }), document: { querySelectorAll: () => [] }, CM: { docs: {}, sort: 'new', shown: 20, ready: true, cur: '' }, CM_MAX: 500, esc: s => String(s), console, Array, Object, JSON, Math };
  vm.createContext(ctx); vm.runInContext(UI, ctx);
  return { ctx, calls, jump, jn, box, click: () => listeners.click() };
}

test('후기 남기기: 누르면 코멘트 칸으로 부드럽게 내려가고 입력창에 커서를 둔다(내려가는 동작을 끊지 않게 preventScroll)', () => {
  const t = load(); t.click();
  assert.deepEqual(JSON.parse(JSON.stringify(t.calls)), [['scroll', { behavior: 'smooth', block: 'start' }], ['focus', { preventScroll: true }]]);
});

test('후기 남기기: 움직임 줄이기 설정이면 부드럽게 말고 바로 간다', () => {
  const t = load({ reduced: true }); t.click();
  assert.equal(t.calls[0][1].behavior, 'auto');
});

test('후기 남기기: 입력창이 아직 없거나(읽기 전용·불러오는 중) 코멘트 칸이 숨겨져 있으면 오류 없이 — 칸이 있으면 내려가기만, 숨겨져 있으면 아무것도 안 한다', () => {
  const a = load({ taHere: false }); a.click(); assert.deepEqual(a.calls.map(c => c[0]), ['scroll']);
  const b = load({ boxHidden: true }); b.click(); assert.deepEqual(b.calls, []);
});

test('후기 남기기: 마크업·모양 — 상세 맨 위 줄(← 캐릭터 목록 옆)에 따로 있는 버튼이고, 처음엔 숨겨져 있다가 코멘트 칸이 보일 때만 보인다', () => {
  const m = /<div class="detail-top">([\s\S]*?)<\/div>/.exec(HTML); assert.ok(m, '상세 맨 위 줄');
  assert.match(m[1], /<a class="back" href="#캐릭터-목록">/); assert.match(m[1], /<button type="button" class="cm-jump" id="cm-jump"[^>]* hidden>/); assert.match(m[1], /후기 남기기/); assert.match(m[1], /id="cm-jump-n"/);
  assert.ok(HTML.indexOf('id="cm-jump"') < HTML.indexOf('id="cmtbox"'), '버튼은 위, 코멘트 칸은 맨 아래');
  assert.match(UI, /var jb = \$\('cm-jump'\); if \(jb\) jb\.hidden = !c;/); assert.match(UI, /\$\('cm-jump-n'\)/);
  assert.match(CSS, /\.cm-jump \{/); assert.match(CSS, /\.cm-jump:focus-visible/); assert.match(CSS, /\[data-theme="dark"\] \.cm-jump/);
});
