// Playlist(features/media/playlist.js + content/media/songs.js) 시험 — 화면 없이 자료·검색·재생 순서만 실행해요.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';

const rd = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const player = rd('apps/web/src/features/media/player.js');
const YT = /function ytIdOf\(v\) \{.*\}/.exec(player)[0];
function load(claude) {
  const mem = {}, c = { window: claude ? { claude: { use() {} } } : {}, store: [], load_: k => mem[k] ?? null, store_: (k, v) => { mem[k] = v; },
    esc: s => String(s == null ? '' : s).replace(/[&<>"']/g, ch => '&#' + ch.charCodeAt(0) + ';'), fmt: s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'),
    avatarImg: () => '', charHash: x => '#' + x.name, ytUrl: id => 'https://www.youtube.com/watch?v=' + id };
  vm.createContext(c); vm.runInContext(YT + '\n' + rd('content/media/songs.js') + '\n' + rd('apps/web/src/features/media/playlist.js'), c);
  return c;
}
const plain = x => JSON.parse(JSON.stringify(x));
const CHARS = Object.entries(JSON.parse(rd('character-site/data/characters.json'))).map(([id, c]) => ({ id, ...c }));
const base = { q: '', kind: 'all', inst: false, like: false, sort: 'new' };
const names = rels => plain(rels.flatMap(r => r.tr.map(t => t.t)));

test('노래 자료: 발매 id 와 영상 ID 가 겹치지 않고 형식이 맞다', () => {
  const S = load().window.NTE_SONGS, ids = S.map(r => r.id), y = S.flatMap(r => r.tr.flatMap(t => [t.y, t.mv].filter(Boolean)));
  assert.equal(new Set(ids).size, ids.length); assert.equal(new Set(y).size, y.length, '같은 영상 ID 가 두 번');
  for (const v of y) assert.match(v, /^[A-Za-z0-9_-]{11}$/);
  for (const r of S) { assert.match(r.id, /^[a-z0-9-]+$/); assert.match(r.d, /^\d{4}-\d\d-\d\d$/); assert.ok(['ep', 'theme', 'album', 'cover', 'game'].includes(r.k), r.id); assert.ok(r.tr.length); }
  assert.deepEqual([...S.map(r => r.d)].sort().reverse(), plain(S.map(r => r.d)), '최신이 위');
});

test('캐릭터 정보의 테마곡은 모두 Playlist 에 있고 캐릭터 이름이 이어진다', () => {
  const c = load(), rels = c.plsReleases(c.window.NTE_SONGS, CHARS);
  const all = new Set(rels.flatMap(r => r.tr.flatMap(t => [t.y, t.mv])));
  for (const ch of CHARS) for (const t of ch.themes || []) if (t.yt) assert.ok(all.has(t.yt), ch.name + ' ' + t.title);
  const who = id => plain(rels.find(r => r.id === id).who.map(x => x.name));
  assert.deepEqual(who('halfway-to-somewhere'), ['니샤']); assert.deepEqual(who('beast'), ['신쿠']);
  assert.ok(who('god-knows').includes('아카네 린')); assert.deepEqual(who('fm88-6'), []);
});

test('캐릭터 정보에만 넣은 새 EP 도 반주곡과 한 묶음으로 저절로 붙는다', () => {
  const c = load(), nu = { id: 'p99', name: '앨리', themes: [{ title: '앨리 EP | New Song', yt: 'AAAAAAAAAA1', artist: 'X' }, { title: '앨리 EP | New Song (Inst.)', yt: 'AAAAAAAAAA2' }, { title: '아직 없음' }], videos: [{ url: 'https://www.youtube.com/watch?v=AAAAAAAAAA1', date: '2027-01-13' }] };
  const r = c.plsReleases(c.window.NTE_SONGS, [...CHARS, nu]).at(-1);
  assert.equal(r.t, 'New Song'); assert.equal(r.d, '2027-01-13'); assert.deepEqual(plain(r.tr.map(t => [t.t, t.inst])), [['New Song', false], ['New Song (Inst.)', true]]);
  assert.equal(c.plsFilter(c.plsReleases(c.window.NTE_SONGS, [...CHARS, nu]), base, [])[0].t, 'New Song', '최신순 맨 위');
});

test('검색 · 분류 · 반주곡 · 좋아요 · 정렬', () => {
  const c = load(), rels = c.plsReleases(c.window.NTE_SONGS, CHARS), f = o => c.plsFilter(rels, { ...base, ...o }, o.likes || []);
  assert.ok(names(f({})).every(t => !/Instrumental/.test(t)), '기본은 반주곡을 뺌'); assert.ok(names(f({ inst: true })).some(t => /Instrumental/.test(t)));
  assert.deepEqual(names(f({ q: '니샤' })), ['Halfway to Somewhere']); assert.deepEqual(names(f({ q: 'frequencyfinder' })), ['Frequency☆Finder'], '기호·띄어쓰기 무시');
  assert.deepEqual(names(f({ q: 'raon' })), ['Play on! (Korean Ver.)']); assert.deepEqual(names(f({ q: '샛별과 바다' })), ['Morning Star and the Sea']);
  assert.equal(names(f({ kind: 'album' })).length, 11); assert.deepEqual(names(f({ q: '없는노래' })), []);
  assert.deepEqual(names(f({ like: true })), []); assert.deepEqual(names(f({ like: true, likes: ['oEERAB_pvr0'] })), ['Elysium']);
  assert.equal(f({ sort: 'old' })[0].id, 'round-and-round'); assert.equal(f({})[0].id, 'halfway-to-somewhere');
});

test('재생 순서: 주소 없는 곡은 빠지고, 섞어도 곡은 그대로, 음원이 막히면 쓸 공식 영상이 함께 실린다', () => {
  const c = load(), rels = c.plsFilter(c.plsReleases(c.window.NTE_SONGS, CHARS), { ...base, inst: true }, []), q = c.plsQueue(rels);
  assert.ok(q.every(t => /^[\w-]{11}$/.test(t.yt))); assert.equal(q.length, names(rels).length - 2);
  assert.deepEqual(plain(q[0]), { key: 'M6GVLpCzhDg', title: 'Halfway to Somewhere', artist: 'Shymie', album: '', yt: 'M6GVLpCzhDg', alt: 'Yh4Ef4VIwV4', cover: 'https://i.ytimg.com/vi/M6GVLpCzhDg/mqdefault.jpg' });
  const s = c.plsShuffle(q, () => 0); assert.notDeepEqual(plain(s), plain(q)); assert.deepEqual(plain(s.map(t => t.key)).sort(), plain(q.map(t => t.key)).sort());
});

test('좋아요는 브라우저에 저장되고 다시 누르면 풀린다', () => {
  const c = load(); assert.equal(c.plsLikeToggle('a'), true); assert.deepEqual(plain(c.plsLikes()), ['a']); assert.equal(c.plsLikeToggle('a'), false); assert.deepEqual(plain(c.plsLikes()), []);
});

test('사이트는 재생 버튼, 아티팩트는 유튜브 링크가 나온다', () => {
  const t = { key: 'M6GVLpCzhDg', t: '<b>', a: '', s: 61, y: 'M6GVLpCzhDg', mv: 'Yh4Ef4VIwV4' };
  const site = load().plsTrackHtml(t, 1, []), art = load(true).plsTrackHtml(t, 1, []);
  assert.match(site, /<button[^>]*data-pls="play"/); assert.match(site, /data-pls="mv"/); assert.ok(!site.includes('<b><b>'), '제목은 글자로만');
  assert.match(art, /<a class="pls-play" href="https:\/\/www\.youtube\.com\/watch\?v=M6GVLpCzhDg"/); assert.ok(!/data-pls="(play|mv)"/.test(art));
  assert.match(load().plsTrackHtml({ ...t, y: '', mv: '' }, 1, []), /준비 중/);
});

test('게임 속 음반(Tayge Tayge Rhythm): 다른 곡과 같은 재생·좋아요 줄로 나오고 영상 단추는 없다', () => {
  const c = load(), all = c.plsReleases(c.window.NTE_SONGS, CHARS), r = all.find(x => x.id === 'tayge-tayge-rhythm'), row = c.plsTrackHtml(r.tr[0], 1, [], r), html = c.plsRelHtml(r, []);
  assert.match(row, /data-pls="play" data-v="uGa6PgNkOcg"/); assert.match(row, /data-pls="fav"/); assert.match(row, /5:51/); assert.doesNotMatch(row, /data-pls="mv"|YouTube ↗/);
  assert.equal(c.plsQueue([r])[0].cover, 'assets/playlist/NTE_img_AlbumCover_tayge-tayge-rhythm.jpg');
  assert.match(html, /팬 업로드 연장판/); assert.doesNotMatch(html, /releaseVideo/);
  assert.deepEqual(names(c.plsFilter(all, { ...base, q: '타기도' }, [])), ['Tayge Tayge Rhythm']); assert.deepEqual(names(c.plsFilter(all, { ...base, kind: 'game' }, [])), ['Tayge Tayge Rhythm']);
});

test('플레이어: 반복 버튼의 처음 표시가 실제 설정과 맞고, 듣는 중에는 화면을 옮겨도 목록이 유지된다', () => {
  assert.match(player, /\n  \$\('pl-loop'\)\.setAttribute\('aria-pressed', loopOn/);
  assert.match(player, /if \(queueOn\) \{\s*if \(ytState === 1 \|\| ytState === 3 \|\| rtInner\(location\.hash\) === 'playlist'\) return;/);
});

test('플레이어: 다른 브라우저 탭을 보는 동안에도 멈추지 않고, 재생 상태와 다음 곡 넘김이 이어진다', () => {
  const c = { ytMode: true, player: {}, panel: {}, document: { hidden: true } }; vm.createContext(c);
  vm.runInContext(/function ytLive\(\) \{.*\}/.exec(player)[0], c);
  assert.equal(c.ytLive(), true); c.panel.hidden = true; assert.equal(c.ytLive(), false, '틀 영상이 없을 때');
  assert.doesNotMatch(player, /visibilitychange/);
});

test('플레이어: 기본은 접힌 채로 재생하고, 접기·펼치기는 재생을 멈추지 않는다', () => {
  const fn = n => player.slice(player.indexOf('  function ' + n + '('), player.indexOf('\n  }\n', player.indexOf('  function ' + n + '(')));
  assert.doesNotMatch(fn('setPanel'), /doPause/); assert.match(fn('startYT'), /if \(panel\.hidden\) setPanel\(false\);/);
  const html = rd('apps/web/src/app/player.html');   // 영상 칸은 바의 커버 자리에 고정(옮기면 영상이 처음부터 다시 불러와져요)
  assert.ok(html.indexOf('id="pl-cover"') < html.indexOf('id="yt-host"') && html.indexOf('id="yt-host"') < html.indexOf('id="pl-title"'));
});

test('플레이어: 음량 조절은 폰에서도 스피커 단추로 열 수 있고, 밝은 화면용 막대 색이 따로 있다', () => {
  const html = rd('apps/web/src/app/player.html'), css = rd('apps/web/src/features/media/player.css') + rd('apps/web/src/features/media/playlist.css');
  const box = html.slice(html.indexOf('id="pl-volbox"'), html.indexOf('id="pl-loop"'));
  for (const id of ['pl-mute', 'pl-vol', 'pl-volnum']) assert.ok(box.includes('id="' + id + '"'), id);
  assert.match(html, /id="pl-volbtn"[^>]*aria-controls="pl-volbox"/); assert.match(css, /\[data-theme=light\] \.player \.pl-vol \{ --vol-on:var\(--light-green\)/);
  assert.doesNotMatch(css, /(?:\.pl-vol|#pl-mute)\)? \{ ?display: ?none/);
});

test('오늘의 추천은 같은 날에는 일정하고, 서로 다른 앨범에서 반주가 아닌 곡을 5곡 뽑는다', () => {
  const c = load(), all = c.plsReleases(c.window.NTE_SONGS, CHARS);
  const keys = d => plain(c.plsPicks(all, d).map(p => p.t.key));
  assert.deepEqual(keys(20800), keys(20800));
  assert.notDeepEqual(keys(20800), keys(20801));
  for (let d = 20800; d < 20831; d++) {
    const picks = c.plsPicks(all, d);
    assert.equal(picks.length, 5);
    assert.equal(new Set(picks.map(p => p.r.id)).size, 5);
    for (const p of picks) assert.ok(!p.t.inst && (p.t.y || p.t.mv));
  }
  assert.equal(c.plsPicks([], 1).length, 0);
  assert.equal(c.plsPicks(all.slice(0, 1), 1).length, 1);
});

test('앨범 소개는 공식 영상 또는 음원 설명으로 연결하고 원문 줄바꿈을 유지한다', () => {
  const c = load();
  for (const r of c.plsReleases(c.window.NTE_SONGS, CHARS)) {
    const html = c.plsRelHtml(r, []);
    const section = html.match(/<section class="releaseAbout">(.+?)<\/section>/s)?.[1];
    if (!c.PLS_INTRO[r.id]) { if (r.n) assert.ok(section.includes('<p>' + c.esc(r.n) + '</p>'), r.id); else assert.equal(section, undefined); continue; }
    const source = c.plsClipList(r)[0]?.[0] || r.tr[0].y;
    assert.ok(section.includes('href="' + c.ytUrl(source) + '"'), r.id);
    assert.ok(section.includes('<p>' + c.esc(c.PLS_INTRO[r.id]) + '</p>'), r.id);
    assert.doesNotMatch(section.split('<p>')[1], /https?:|지금 바로 다운로드|Provided to YouTube/);
  }
  assert.equal(c.PLS_INTRO['halfway-to-somewhere'].split('\n').length, 3);
});

test('앨범 표지: 사이트와 아티팩트가 같은 파일을 쓰고, 아티팩트에는 막혀 있는 유튜브 그림이 들어가지 않는다', () => {
  const files = new Set(readdirSync(new URL('../../character-site/assets/playlist/', import.meta.url)));
  for (const c of [load(), load(true)]) for (const r of c.plsReleases(c.window.NTE_SONGS, CHARS)) {
    const src = c.plsCover(r);
    assert.equal(src, 'assets/playlist/NTE_img_AlbumCover_' + r.id + '.jpg'); assert.ok(files.has(src.split('/').pop()), r.id + ' 표지 파일');
  }
  const a = load(true);
  for (const r of a.plsReleases(a.window.NTE_SONGS, CHARS)) assert.ok(!a.plsRelHtml(r, []).includes('i.ytimg.com'), r.id);
  assert.match(load().plsCover({ id: 'x-new', tr: [{ y: 'AAAAAAAAAA1' }] }), /i\.ytimg\.com\/vi\/AAAAAAAAAA1/, '표지가 없는 새 발매');
});

test('오늘의 추천은 캐릭터 EP를 포함해 앨범 표지를 사용하고 곡 키를 유지한다', () => {
  const c = load();
  for (const r of c.plsReleases(c.window.NTE_SONGS, CHARS)) {
    const t = r.tr[0];
    c.PLS.picks = [{ r, t }];
    c.PLS.pick = 0;
    const html = c.plsHero();
    assert.ok(html.includes('class="pls-sq"') && html.includes(c.plsCover(r)), r.id);
    assert.ok(html.includes('data-v="' + t.key + '"'));
  }
});

test('Spotify 곡 주소는 버전별로 다르고 YouTube 음원이 없는 반주곡도 열 수 있다', () => {
  const c = load(), rels = c.plsReleases(c.window.NTE_SONGS, CHARS);
  const tracks = rels.flatMap(r => r.tr), ids = tracks.map(t => t.sp).filter(Boolean);
  assert.equal(new Set(ids).size, ids.length);
  for (const t of tracks.filter(t => t.sp && !t.y && !t.mv)) {
    assert.ok(c.plsTrackHtml(t, 1, []).includes('https://open.spotify.com/track/' + t.sp));
  }
  const links = { 'pl-music': {}, 'pl-spotify': { lastChild: {} } };
  c.$ = id => links[id];
  vm.runInContext(player.slice(player.indexOf('function setListenLinks'), player.indexOf('function loadYT')), c);
  for (const t of tracks.filter(t => t.y)) {
    c.setListenLinks(t.mv || t.y);
    assert.equal(links['pl-music'].href, 'https://music.youtube.com/watch?v=' + t.y);
    assert.equal(links['pl-spotify'].href, t.sp ? 'https://open.spotify.com/track/' + t.sp : 'https://open.spotify.com/search/' + encodeURIComponent('NTE10AM ' + t.t));
  }
});
