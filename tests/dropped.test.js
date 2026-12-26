// 골라 둔 영상 빼기: 요청 처리, 모든 화면에서 사라지는지, 링크로 다시 등록하기
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { load, scripts, plain, root } = require('./load.js');
const { serialize, handle, handleDrop } = require('../tools/register.js');
const files = scripts().filter((f) => f !== 'js/app.js');
const place = { location: { protocol: 'https:', hash: '', origin: 'https://example.test' } };
const AIN = load(files, place);
const R = AIN.register;
const issue = (action, v) => ({ title: R.issueTitle(action, v.title), body: new URL(R.issueUrl('a/b', action, { yt: v.yt, title: v.title })).searchParams.get('body') });
const entry = (v) => ({ id: v.id, yt: v.yt, title: v.title, channel: v.channel, added: '2026-12-26' });
const curated = AIN.data.videos.filter((v) => !v.pick);

// 뺀 영상 목록을 넣어 사이트를 새로 불러온다. 목록 파일은 주차와 영상 자료 다음, js 앞에 와야 한다.
function site(dropped, added) {
  const file = path.join(os.tmpdir(), `aitube-dropped-${process.pid}.js`);
  // 등록한 영상(added)을 주면 그 목록으로 바꾼다.
  fs.writeFileSync(file, serialize(dropped, 'dropped') + (added ? serialize(added, 'added') : ''));
  try {
    const B = load(files.flatMap((f) => (f === 'data/added.js' ? [f, path.relative(root, file)] : [f])), place);
    B.state = B.store.create(null);
    return B;
  } finally { fs.unlinkSync(file); }
}
const draw = (B, hash) => { const r = B.core.route(hash); return String(B.views[r.name](r).body); };
const PAGES = ['home', 'weeks', 'topics', 'playlists', 'picks', 'news', 'notes', 'my', 'search?q=AI', ...AIN.data.weeks.map((w) => `week/${w.n}`)];

test('영상을 빼고, 모자라게 된 주차를 알려 준다', () => {
  // 교수자가 등록한 영상이 있어도 결과가 같도록, 1주차를 골라 둔 영상 5편으로 맞춘다.
  const weeks = AIN.data.weeks.map((w) => ({ ...w, videos: w.videos.filter((id) => curated.some((c) => c.id === id)).slice(0, 5) }));
  const DATA = { register: R, data: { ...AIN.data, weeks } };
  const v = curated.find((x) => x.id === weeks[0].videos[0]);
  const cut = handleDrop([], issue('remove', v), DATA, '2026-12-26');
  assert.deepEqual([cut.ok, plain(cut.list)], [true, [plain(entry(v))]]);
  assert.match(cut.text, /1주차 영상이 4편 남았습니다/);
  assert.equal(handleDrop(cut.list, issue('remove', v), AIN, '2026-12-26').ok, false, '두 번 빼기');
  assert.equal(handleDrop([], issue('remove', { yt: 'aaaaaaaaaaa', title: '없는 영상' }), AIN, '2026-12-26').ok, false);
  assert.equal(handleDrop([], { title: '[영상 빼기] x', body: '' }, AIN, '2026-12-26').ok, false);
  const extra = curated.find((x) => AIN.data.weeks.some((w) => w.more.includes(x.id)));
  assert.equal(handleDrop([], issue('remove', extra), AIN, '2026-12-26').text, '사이트에서 영상을 뺐습니다.');
});
test('뺀 영상은 모든 화면에서 사라지고, 적어 둔 노트는 남으며, 링크로 다시 등록할 수 있다', async () => {
  const v = curated.find((x) => x.id === AIN.data.weeks[2].videos[0]);
  const B = site([entry(v)]);
  assert.equal(B.data.videos.length, AIN.data.videos.length - 1);
  PAGES.filter((p) => p !== 'picks').forEach((p) => assert.ok(!draw(B, `#/${p}`).includes(`watch/${v.id}`), p));
  assert.equal(B.views.watch({ arg: v.id, query: {} }).title, '찾을 수 없는 화면');
  assert.doesNotMatch(draw(B, '#/picks'), /되돌리기/);
  B.state.setVideoNote(v.id, '내가 적은 노트');
  assert.match(draw(B, '#/notes'), new RegExp(`youtube.com/watch\\?v=${v.yt}[\\s\\S]*내가 적은 노트`));
  const again = R.clean({ yt: v.yt, title: v.title, channel: v.channel, sec: 60, topic: 'basics', week: 0, level: '입문', lang: 'ko' }, AIN.data).item;
  const add = { title: R.issueTitle('add', v.title), body: new URL(R.issueUrl('a/b', 'add', again)).searchParams.get('body') };
  const back = await handle([], add, B, async () => ({}), '2026-12-26');
  assert.equal(back.ok, true, back.text);
  const C = site([entry(v)], back.list);
  assert.equal(C.data.videos.filter((x) => x.yt === v.yt).length, 1);
  assert.match(draw(C, '#/picks'), new RegExp(`watch/v-yt-${v.yt}`));
});
test('영상을 빼면 로드맵, 홈, 내 학습의 영상 수가 함께 줄어든다', () => {
  const [cut, other] = curated.filter((v) => AIN.data.weeks[2].videos.includes(v.id));
  const numbers = (B) => {
    [cut, other].forEach((v) => B.state.watch(v.id, 10, 1));
    return [/<strong>(\d+\/\d+)<\/strong><span>열어 본 영상/.exec(draw(B, '#/weeks'))[1], /<small>(\d+\/\d+)<\/small>/.exec(draw(B, '#/weeks').split('href="#/week/3">3주')[1])[1],
      /국내외 영상 (\d+)편/.exec(draw(B, '#/home'))[1], /<strong>(\d+)편<\/strong>을 열어/.exec(draw(B, '#/my'))[1]];
  };
  const all = AIN.data.videos.length;
  const week = AIN.ui.weekVideos(AIN.data.weeks[2]).length;
  assert.deepEqual(numbers(site([])), [`2/${all}`, `2/${week}`, `${all}`, '2']);
  assert.deepEqual(numbers(site([entry(cut)])), [`1/${all - 1}`, `1/${week - 1}`, `${all - 1}`, '1']);
});
test('영상을 모두 빼도 화면이 열린다', () => {
  const B = site(curated.map(entry));
  PAGES.forEach((p) => assert.doesNotMatch(draw(B, `#/${p}`), /undefined|NaN|\[object Object\]/, p));
  B.data.videos.forEach((v) => assert.ok(draw(B, `#/watch/${v.id}`)));
});
test('모든 영상의 YouTube 단추 오른쪽에 빼기가 있고, 지금 뺀 목록은 형식에 맞는다', () => {
  AIN.state = AIN.store.create(null);
  AIN.data.videos.forEach((v) => assert.match(draw(AIN, `#/watch/${v.id}`), /YouTube에서 보기(?:(?!<\/div>)[\s\S])*class="pill (?:small)? cut"[^>]*>(?:(?!<\/a>)[\s\S])*<span>빼기<\/span><\/a><\/div>/, v.id));
  const now = plain(load(['data/dropped.js']).data.dropped);
  now.forEach((x) => { assert.match(x.id, /^v-/); assert.match(x.yt, /^[\w-]{11}$/); assert.ok(x.title && x.channel); });
  const B = site(now);
  PAGES.forEach((p) => assert.ok(draw(B, `#/${p}`), p));
});
test('빼기 단추는 추천 영상, 시청 화면에 있고 되돌리기는 없다', () => {
  const B = site([entry(curated[0])]);
  const picks = draw(B, '#/picks');
  assert.equal((picks.match(/class="pill small cut"[^>]*><svg[^>]*><use href="#i-trash"\/><\/svg><span>빼기/g) || []).length, B.data.videos.filter((v) => v.pick).length);
  assert.doesNotMatch(picks, /등록한 영상 빼기/);
  assert.doesNotMatch(draw(B, '#/home'), / cut"/, '빼기는 추천 영상 화면의 카드에만 있다');
  assert.doesNotMatch(picks, /되돌리기/);
  assert.doesNotMatch(draw(B, '#/news'), /소식 빼기 \(교수자용\)/);
  assert.match(draw(B, `#/watch/${curated[1].id}`), /class="pill (?:small)? cut"[^>]*><svg[^>]*><use href="#i-trash"\/><\/svg><span>빼기/);
});
