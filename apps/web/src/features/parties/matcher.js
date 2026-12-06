  // ── 파티 매칭(계산만) ── DOM·저장소·서버를 모르는 순수 함수예요. 입력 = 슬롯 목록 + 보유 자료, 출력 = 배치 결과.
  // slots: [ { o: [ [캐릭터id, 최소돌파0~6], … ] }, … ]   owned: { 캐릭터id: 보유 돌파(0~6) }   → { n: 채운 슬롯 수, as: [슬롯별 배치된 캐릭터id 또는 null] }
  // 규칙: 보유 돌파가 후보의 최소 돌파 이상일 때만 채우고, 같은 캐릭터는 한 파티 안에서 한 슬롯만 채워요. 가능한 모든 배치를 따져 가장 많이 채우는 것을 골라요.
  // 내가 가진 캐릭터로 슬롯을 최대한 채우기(같은 캐릭터는 한 슬롯에만)
  function ptMatch(slots, owned) {
    var best = { n: -1, as: [] };
    (function go(i, used, as, n) {
      if (n + (slots.length - i) <= best.n) return;
      if (i === slots.length) { best = { n: n, as: as.slice() }; return; }
      slots[i].o.forEach(function (p) {
        if (owned[p[0]] !== undefined && owned[p[0]] >= p[1] && !used[p[0]]) { used[p[0]] = 1; as[i] = p[0]; go(i + 1, used, as, n + 1); used[p[0]] = 0; as[i] = null; }
      });
      as[i] = null; go(i + 1, used, as, n);
    })(0, {}, [], 0);
    return best;
  }
