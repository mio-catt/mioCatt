// 소식 배너 칸 이동 계산(calendar/banner-motion.js) 시험 — DOM 없이 입력→출력만 확인해요.
// 연타하면 끝에서 처음으로 넘어갈 때 한 바퀴를 거꾸로 되감던 문제를 막는 규칙이에요.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const src = readFileSync(new URL('../../apps/web/src/features/calendar/banner-motion.js', import.meta.url), 'utf8');
const c = {}; vm.runInNewContext(src + '\nthis.api={bnPhys,bnIdxOf,bnAim}', c);
const { bnPhys, bnIdxOf, bnAim } = c.api;
const N = 13, close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, a + ' ≠ ' + b);

test('파일은 DOM·화면 상태를 쓰지 않는다', () => {
  assert.ok(!/\b(document|window|localStorage|fetch|\$|esc)\b/.test(src.replace(/\/\/.*$/gm, '')));
});

test('bnPhys: 항상 1 이상 n+1 미만으로 접고, 한 바퀴(n)만큼만 옮겨요', () => {
  for (const u of [-27.3, -13, -1, 0, 0.4, 1, 6.5, 13, 13.6, 14, 15.2, 40]) {
    const q = bnPhys(u, N); assert.ok(q >= 1 && q < N + 1, u + '→' + q);
    close((((q - u) % N) + N) % N, 0) || 0;
  }
  close(bnPhys(1, N), 1); close(bnPhys(13, N), 13);
  close(bnPhys(14, N), 1);       // 처음 복제 자리 = 첫 칸
  close(bnPhys(0, N), 13);       // 끝 복제 자리 = 마지막 칸
  close(bnPhys(14.4, N), 1.4); close(bnPhys(0.4, N), 13.4); close(bnPhys(-1, N), 12);
});

test('bnPhys: 위치를 조금씩 바꾸면 접힌 위치는 이어지거나(±작은 값) 한 바퀴만 건너뛰어요(화면 같음)', () => {
  for (const dir of [1, -1]) {
    let u = 5, prev = bnPhys(u, N);
    for (let i = 0; i < 4000; i++) {
      u += dir * 0.037; const q = bnPhys(u, N), d = q - prev;
      assert.ok(Math.abs(d) < 0.05 || Math.abs(Math.abs(d) - N) < 0.05, 'jump ' + d);
      prev = q;
    }
  }
});

test('bnIdxOf: 복제 자리는 반대편 진짜 칸', () => {
  assert.equal(bnIdxOf(0, N), N - 1); assert.equal(bnIdxOf(1, N), 0);
  assert.equal(bnIdxOf(N, N), N - 1); assert.equal(bnIdxOf(N + 1, N), 0);
  assert.equal(bnIdxOf(-1, N), N - 2); assert.equal(bnIdxOf(N + 2, N), 1); assert.equal(bnIdxOf(27, N), 0);
});

test('끝 칸에서 다음 · 첫 칸에서 이전을 연타해도 한 칸씩 같은 방향으로만 간다', () => {
  let u = N; const seen = [];
  for (let i = 0; i < 5; i++) { u += 1; seen.push(bnIdxOf(u, N)); }
  assert.deepEqual(seen, [0, 1, 2, 3, 4]);          // 끝 → 처음 → 계속 앞으로
  u = 1; const back = [];
  for (let i = 0; i < 5; i++) { u -= 1; back.push(bnIdxOf(u, N)); }
  assert.deepEqual(back, [12, 11, 10, 9, 8]);       // 처음 → 끝 → 계속 뒤로
});

test('bnAim: 점 클릭은 앞·뒤 중 가까운 쪽(복제 칸 경유 포함)', () => {
  close(bnAim(1, 12, N), 0);          // 첫 칸 → 마지막 칸: 뒤로 한 칸
  close(bnAim(13, 0, N), 14);         // 마지막 칸 → 첫 칸: 앞으로 한 칸
  close(bnAim(2, 7, N), 8);           // 가운데(6칸 이내): 직진
  close(bnAim(7, 0, N), 1);
  close(bnAim(2, 8, N), -4);          // 7칸 앞이면 뒤로 6칸(복제 칸 경유)이 더 가까움
  close(bnAim(13.6, 0, N), 14);       // 이동 중(소수 위치)에도 가까운 쪽
  close(bnAim(30, 2, N), 29);         // 몇 바퀴 돈 뒤에도 같은 규칙
});

test('bnAim: 목표는 항상 원하는 칸이고 거리는 n/2 이하', () => {
  for (const n of [2, 3, 5, 13, 14]) for (let cur = -30; cur <= 40; cur += 0.37) for (let j = 0; j < n; j++) {
    const u = bnAim(cur, j, n);
    assert.equal(bnIdxOf(u, n), j); assert.ok(Math.abs(u - cur) <= n / 2 + 1e-9, `n=${n} cur=${cur} j=${j} u=${u}`);
  }
});

test('무작위 연타 1만 번: 칸 번호는 누른 횟수대로 정확히 도착한다', () => {
  let seed = 11; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  for (const n of [2, 3, 7, 13]) {
    let idx = 0, tgt = 1;                              // tgt: 가는 중인 목표 u
    for (let i = 0; i < 10000; i++) {
      const r = rnd(); let want;
      if (r < .45) { tgt += 1; want = (idx + 1) % n; }
      else if (r < .9) { tgt -= 1; want = (idx + n - 1) % n; }
      else { const j = Math.floor(rnd() * n); tgt = bnAim(tgt, j, n); want = j; }
      idx = bnIdxOf(tgt, n); assert.equal(idx, want, `n=${n} step=${i}`);
    }
  }
});
