// 이환 노래 모음(유틸리티 › Playlist). 발매(EP·앨범·싱글) 한 덩어리씩, 최신이 위예요. 여기서는 자료만 두고 화면은 apps/web/src/features/media/playlist.js 가 그려요.
//   id   영문·숫자·- 만(겹치지 않게)
//   k    'ep'(캐릭터 EP) | 'theme'(게임 테마곡) | 'album'(앨범) | 'cover'(커버) | 'game'(게임 속 음반: 공식 음원이 따로 없는 곡)
//   t    발매 제목 · ko 한국어 제목(있을 때만) · d 음원 공개일 'YYYY-MM-DD'
//   tr   수록곡 [{ t: 제목, a: 노래한 사람, s: 길이(초), y: 유튜브 음원 ID, sp: Spotify 곡 ID, mv: 유튜브 공식 영상 ID, i: 1(반주만 있는 곡) }]
//        y 는 공식 음원 채널(NTE10AM - Topic, UCSCFh5RDT1SI2Ko7t6o9Nrg), mv 는 공식 이환 채널 등의 영상이에요. y 가 안 틀어지면 mv 로 한 번 더 시도해요. y 가 없으면 '준비 중'으로 나와요. 방문자의 '좋아요'는 y 로 기억해요.
//        ln 은 사이트에서 틀지 않고 유튜브로만 연결하는 영상 ID 예요(팬이 올린 음원 등). y·mv 없이 ln 만 적으면 재생 목록·오늘의 추천에서 빠지고 'YouTube ↗' 링크만 나와요.
//   n    게임 속 설명(도감 글 그대로) · disc 1 이면 표지가 배경이 투명한 둥근 음반이에요(NTE_img_AlbumCover_<id>.webp, 나머지는 .jpg)
// 캐릭터 이름은 적지 않아도 돼요: 캐릭터 정보의 테마곡(themes)에 같은 영상 ID 가 있으면 저절로 이어져요.
// 새 캐릭터 EP 를 캐릭터 정보에만 넣어도 Playlist 에 저절로 나와요(여기에 적으면 공개일·길이까지 보여요).
// 제목·공개일·길이는 2026-12-31 에 유튜브 공식 음원 채널에서 확인했어요. 빈 y 두 곡(Champion! · Round and Round 의 Instrumental)은 주소를 아직 못 찾은 곡이에요.
window.NTE_SONGS = [
  { id: 'halfway-to-somewhere', k: 'ep', t: 'Halfway to Somewhere', d: '2026-12-24', tr: [
    { t: 'Halfway to Somewhere', a: 'Shymie', s: 223, y: 'M6GVLpCzhDg', sp: '2QsiIBYiHItk2Y8zdofsUd', mv: 'Yh4Ef4VIwV4' },
    { t: 'Halfway to Somewhere (Instrumental)', s: 223, y: 'CaXRr6J3AD8', sp: '4x6IX2jy4Emv9DGhiimKUn', i: 1 } ] },
  { id: 'blue-light', k: 'ep', t: 'Blue Light', d: '2026-12-02', tr: [
    { t: 'Blue Light', a: 'B SHARK', s: 195, y: 'YhXiDpcESVs', sp: '53YLnuT2QRHYhQAlNnWDev', mv: '-HWX8YOe4vo' },
    { t: 'Blue Light (Instrumental)', s: 195, y: 'IUAIasTuQtQ', sp: '4kLYM947OqKjEYLjj9q4oX', i: 1 } ] },
  { id: 'here-we-are-again', k: 'ep', t: 'Here we are again', d: '2026-11-11', tr: [
    { t: 'Here we are again', a: 'CielA', s: 214, y: 'fHhCFHeU71o', sp: '1LHNBiOfh6BjIzsMkb1XrV', mv: 'iPElQlsQnnU' },
    { t: 'Here we are again (Instrumental)', s: 214, y: 'Myxs4F1X9gQ', sp: '3l9g2csFSmH4MNoIXPedKu', i: 1 } ] },
  { id: 'morning-star-and-the-sea', k: 'ep', t: 'Morning Star and the Sea', ko: '샛별과 바다', d: '2026-10-21', tr: [
    { t: 'Morning Star and the Sea', a: '長谷川育美', s: 183, y: 'zzmrOcERn-g', sp: '5fenH1yWdogG69AjyxY6n1', mv: 'ogUombqWqeE' },
    { t: 'Morning Star and the Sea (Instrumental)', s: 183, y: 'AfPHu-tPyW4', sp: '0u0YseJp8AC5xaxzAq9hTp', i: 1 } ] },
  { id: 'letters-to-me', k: 'ep', t: 'Letters to me', d: '2026-10-21', tr: [
    { t: 'Letters to me', a: '長谷川育美', s: 245, y: 'l_ZvYmY9Ybo', sp: '4vLQHXq7JaDXIn0Cix5cZC', mv: '8GmaLu9VmDg' },
    { t: 'Letters to me (Instrumental)', s: 245, y: 'S5cbM9UarBw', sp: '6iwQiR95hUViCmyv2aF8Y0', i: 1 } ] },
  { id: 'god-knows', k: 'cover', t: 'God knows… (이환 Cover ver.)', d: '2026-10-15', tr: [
    { t: 'God knows… (이환 Cover ver.)', y: 'elrNHEs1ulU' } ] },
  { id: 'timetrial', k: 'ep', t: 'Timetrial', d: '2026-09-30', tr: [
    { t: 'Timetrial', a: 'DUJU', s: 186, y: 'BYqZZx0lN3U', sp: '0kBxMvONG6I8lef8OGHvyj', mv: 'AmYVv9CMm-w' },
    { t: 'Timetrial (Instrumental)', s: 186, y: '06i-hiHttsM', sp: '19wrYoKmJ1lxHSKfm4A8bg', i: 1 } ] },
  { id: 'frequency-finder', k: 'ep', t: 'Frequency☆Finder', d: '2026-09-09', tr: [
    { t: 'Frequency☆Finder', a: 'Chae-rim', s: 191, y: 't5nJ4jm7Ljw', sp: '3f9u0hkXDpzz4P3c9OI9iq', mv: 'Qj-WzFGj8_E' },
    { t: 'Frequency☆Finder (Instrumental)', s: 191, y: 'LimRm9J6d6s', sp: '5DzBD7xYuuAjh60Vxr5slC', i: 1 } ] },
  { id: 'seven-shades-of-red', k: 'ep', t: 'Seven Shades of Red', d: '2026-08-19', tr: [
    { t: 'Seven Shades of Red', a: 'sakakosmos', s: 214, y: '3UHAMiaTEr4', sp: '7ii2n32Xf9bFcTcUrr3aPz', mv: 'pAxHS7mEGU0' },
    { t: 'Seven Shades of Red (Instrumental)', s: 214, y: 'ABRtRaqnwog', sp: '5Th4WDKuUVJN2lyLKG2pJa', i: 1 } ] },
  { id: 'tayge-tayge-rhythm', k: 'game', t: 'Tayge Tayge Rhythm', d: '2026-08-19', disc: 1, n: '활기찬 전자 음악. 하지만 보컬의 목소리가 어딘가 귀에 익은 듯하다…', tr: [
    { t: 'Tayge Tayge Rhythm', a: '타기도 노래 · 연장판(팬 업로드)', s: 351, ln: 'uGa6PgNkOcg' } ] },
  { id: 'lullaby', k: 'ep', t: 'Lullaby', d: '2026-07-29', tr: [
    { t: 'Lullaby', a: 'Mood & Feel', s: 196, y: 'PuBj7wz1F-k', sp: '1o6lIoLXdau3dtHTpbDlNl', mv: 'R1KM6gL_A6E' },
    { t: 'Lullaby (Instrumental)', s: 196, y: 'EVIzQC9P1gg', sp: '6hzGXXbdyClfMcm5QaZxRP', i: 1 } ] },
  { id: 'whatever-it-says', k: 'ep', t: 'Whatever It Says', d: '2026-07-08', tr: [
    { t: 'Whatever It Says', a: 'Guriri', s: 221, y: 'bE_G8-ZGhDc', sp: '6f0ZCWKPEEBqKGq6rzKqwG', mv: '4JzkNFYx84U' },
    { t: 'Whatever It Says (Instrumental)', s: 221, y: 'wIT2FUrxKuA', sp: '71Q3ZdSwlgG9defQCpHfAK', i: 1 } ] },
  { id: 'beast', k: 'ep', t: 'BEAST!', d: '2026-07-07', tr: [
    { t: 'BEAST!', a: 'Mia Wang', s: 214, y: 'Tn2bF7dnhvg', sp: '7BBlaxbqirrym41DcU1s8m' },
    { t: 'BEAST! (Instrumental)', s: 214, y: '5jO4v5nQQaM', sp: '63TXwLQFVpRG8NjUKdCz1C', i: 1 } ] },
  { id: 'chains-of-the-dark', k: 'ep', t: 'Chains of the Dark', d: '2026-06-24', tr: [
    { t: 'Chains of the Dark', a: 'Josh Paulino', s: 180, y: '0on4bsSoQu0', sp: '4mz1Dv6yzRvURTV9K5RAic', mv: 'P5nVjvK77L8' },
    { t: 'Chains of the Dark (Instrumental)', s: 180, y: 'j0y69Mo1Rtg', sp: '1PzaPWiNuAkrE9j80xZ2Jq', i: 1 } ] },
  { id: '100-crimson-solver', k: 'ep', t: '100% Crimson Solver', d: '2026-06-03', tr: [
    { t: '100% Crimson Solver', a: 'Mood & Feel', s: 185, y: 'K8OOJ8gpXTA', sp: '5I6koQQ28u1KuP1y0T5xJO', mv: 'JDDFo49_tQE' },
    { t: 'Crimson Lullaby', a: 'Azuki Shu', s: 139, y: 'hlUSjxVcRfE', sp: '66g9mf9drBouTwaywMpkf4' },
    { t: '100% Crimson Solver (Instrumental)', s: 185, y: 'RDXH8kusoKc', sp: '6auf7e4IJWA6gtnIuqMGUV', i: 1 },
    { t: 'Crimson Lullaby (Instrumental)', s: 138, y: 'Lla7fLRnA24', sp: '7f5SHyFohbT2Xx5hY4REge', i: 1 } ] },
  { id: 'out-of-sync', k: 'ep', t: 'Out Of Sync', ko: '어긋난 시간', d: '2026-05-26', tr: [
    { t: 'Out Of Sync', a: '李天姿', s: 212, y: '7r7B_29TGHM', sp: '5prog8y3NM0ZwuYJD05ga9', mv: '9e5E90IkP_0' },
    { t: 'Out Of Sync (Chinese Ver.)', a: '李天姿', s: 212, y: 'aeW0j2hjTyg', sp: '7jdsAcogtHRB02h3lH98ui' },
    { t: 'Out Of Sync (Instrumental)', s: 212, y: '5UPsTsVNJNY', sp: '1SHlXsi4plgvWy3Vwq5wXn', i: 1 } ] },
  { id: 'fm88-6', k: 'album', t: 'Tonight\'s Special FM88.6', d: '2026-04-30', tr: [
    { t: 'The Song Of Nightingale', a: 'Kiva', s: 202, y: 'rUD2nIvq1pM', sp: '5nVxbVt9AdN3CBUT3lapTA' },
    { t: 'Tide Gravity', s: 182, y: 'N2GerygrjQs', sp: '7Hotu3YxKTyT3EqInDF6Cj' },
    { t: 'Drowning', s: 105, y: 'wJa2QucBJlA', sp: '1s5XyrQiZFLbMpyEEnwZqj' },
    { t: 'Wandering In The Night', s: 181, y: 'QCvyLPrK-Fo', sp: '56Rz9hJJyDE6r62n0aZ65P' },
    { t: 'Mission Eleven', s: 182, y: 'yMhiSJg17d8', sp: '2jNGIOca00Nsvm9tpb34l1' },
    { t: 'Dream Land', a: '路有依', s: 187, y: 'fGp6ldHXEHc', sp: '5FAaVKKSyiR294JdLxKoxV' },
    { t: 'Day Dream', s: 183, y: 'EeG5ROp1sls', sp: '22eHRqbCHzY8iP9C4FJiRa' },
    { t: 'Ride', a: '澄海伯伯', s: 226, y: 'B9CP66K1PTY', sp: '5Dk9vH50HoCgAKExXzJI7z' },
    { t: 'NightRun', s: 180, y: 'mNVKAbfcsec', sp: '3t3mNqPqTLpOckXLAs3vru' },
    { t: 'Elysium', s: 184, y: 'oEERAB_pvr0', sp: '2drG1vszkG9kKJducGc7WN' },
    { t: 'Chandelier', s: 183, y: '6HwJ08bHcJE', sp: '6MQMEqfRfN0GHhffOA4Sga' } ] },
  { id: 'afterglow', k: 'ep', t: 'Afterglow', d: '2026-04-30', tr: [
    { t: 'Afterglow', a: 'saewool', s: 217, y: 'ez9Pyv4Zxj0', sp: '7iSS2evFXgHYa63jrrTYKi', mv: 'e7xuybqWwBQ' },
    { t: 'Afterglow (Instrumental)', s: 217, y: 'D3a_bgOsVoE', sp: '2HH0JuumdJGvxPagP00ksy', i: 1 } ] },
  { id: 'play-on', k: 'theme', t: 'Play On!', d: '2026-04-25', tr: [
    { t: 'Play on! (Korean Ver.)', a: 'RAON', s: 154, y: 'fUqpY3OhVHo', sp: '0oQl8Puqq0jEuR07aKLL6Q', mv: 'DqRfBJFrHSQ' },
    { t: 'Play on! (English Ver.)', a: 'mill', s: 154, y: 'O9w-xR3Dp58', sp: '5yUJqPMM3EuNUjh7laXSBe' },
    { t: 'Play on! (Japanese Ver.)', a: 'Reol', s: 155, y: 'qif6Y9Bm4O0', sp: '5gLSc8hDi3IRA4UbzvJKgw', mv: 'Slk45QZsn0M' },
    { t: 'Play on! (Chinese Ver.)', a: 'R.E.D', s: 154, y: 'JVmnbFGSWM8', sp: '2BUyz3WpuOzNEbacxHXSRd' },
    { t: 'Play on! (Instrumental)', s: 154, y: 'EykWRfj1pyM', sp: '0ztwFGnUXmgaCXsjcDiyd2', i: 1 } ] },
  { id: 'magical-lights', k: 'ep', t: 'Magical Lights', d: '2026-04-24', tr: [
    { t: 'Magical Lights', a: 'ELLY.K', s: 181, y: 'hcH_-DxnAaA', sp: '48uSpBZI6NPvC2wVJ39Fj0', mv: '089JZUQqsWE' },
    { t: 'Magical Lights (Instrumental)', s: 181, y: '3FcJCWlAf5M', sp: '2anBBtQP7TU9TGGSULpvK0', i: 1 } ] },
  { id: 'champion', k: 'theme', t: 'Champion!', d: '2026-04-18', tr: [
    { t: 'Champion!', a: 'Shabel Tonya', s: 197, y: 'oBQ9TTiPflQ', sp: '1Piy6HZocEtIOvlD1kW6ol', mv: 'm8fuBGyv1RM' },
    { t: 'Champion! (Instrumental)', s: 197, sp: '4pWlP0ZlnHBk7lmRGNNnL6', i: 1 } ] },
  { id: 'round-and-round', k: 'theme', t: 'Round and Round', d: '2026-04-15', tr: [
    { t: 'Round and Round', a: 'Shabel Tonya', s: 191, y: 'y_dvRXn3Cv0', sp: '5FgVQNaNEanPj3HU3R48ka' },
    { t: 'Round and Round (Instrumental)', s: 190, sp: '57cQBa34yGK8AdROnmvthU', i: 1 } ] }
];
