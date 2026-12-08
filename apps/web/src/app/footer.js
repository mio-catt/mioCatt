// 푸터의 '맨 위로' 버튼: 움직임 줄이기 설정이면 바로, 아니면 부드럽게 맨 위로 올라가요.
(function () {
  var up = document.getElementById('sf-up'); if (!up) return;
  up.addEventListener('click', function () {
    var calm = false;
    try { calm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) {}
    try { window.scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }); } catch (e) { window.scrollTo(0, 0); }
  });
})();
