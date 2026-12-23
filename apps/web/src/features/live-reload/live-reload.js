  // ===== 아티팩트 실시간 새로고침 =====
  // 작업(새 버전 게시)이 끝나면 지금 열어둔 아티팩트 화면도 자동으로 최신 내용으로 바뀌어요.
  // GitHub Pages(nteworld.cloud)에는 필요 없어요(새 커밋이 배포되면 다음 방문 때 이미 최신이라). 거기서는
  // window.claude 가 없어 아래에서 곧장 멈추고 아무 일도 하지 않아요.
  // 동작: 게시할 때마다 이 사본에 "빌드 시각"을 심어두고(NTE_BUILD_REV, build-rev.js), 같은 값을
  // 아티팩트 DB(meta/build 문서의 rev 필드)에도 적어요. 화면은 그 문서를 실시간으로 구독하다가, DB 값이
  // 내가 들고 있는 값과 달라지면(= 그 사이 새 버전이 게시됨) 페이지를 새로고침해요.
  // 보던 캐릭터 탭은 주소의 # 부분(라우팅)이라 새로고침해도 그대로예요.
  // 다만 댓글/후기를 입력 중일 수 있으니, 글상자에 포커스가 있고 내용이 있으면 당장 새로고침하지 않고
  // 기다렸다가(2초마다 다시 확인) 입력을 끝내거나 다른 곳을 누른 뒤에 반영해요.
  (function () {
    if (typeof window === 'undefined' || !window.claude || !window.claude.use) return;
    var mine = window.NTE_BUILD_REV;
    // GitHub Pages 쪽은 위의 window.claude 검사에서 이미 멈췄으니, 여기 닿았다면 아티팩트용 한 파일이고
    // build.mjs 가 자리표시자를 실제 값으로 반드시 바꿔 넣은 뒤라 mine 은 항상 실제 빌드 시각이에요.
    if (!mine) return;
    function typing() {
      var el = document.activeElement;
      if (!el) return false;
      var tag = el.tagName;
      if ((tag === 'TEXTAREA' || tag === 'INPUT') && el.value) return true;
      if (el.isContentEditable && el.textContent) return true;
      return false;
    }
    function reloadWhenSafe() {
      if (!typing()) { location.reload(); return; }
      setTimeout(reloadWhenSafe, 2000);
    }
    window.claude.use('db').then(function (db) {
      if (!db) return;
      var pending = false;
      db.doc('meta/build').onSnapshot(function (snap) {
        var data = snap && snap.data ? snap.data() : null;
        var rev = data && data.rev;
        if (rev && String(rev) !== mine && !pending) { pending = true; reloadWhenSafe(); }
      }, function () {});
    }).catch(function () {});
  })();
