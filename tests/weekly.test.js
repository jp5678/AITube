// 매주 일요일 로드맵에 넣는 새 영상: 고르기, 바꾸기, 화면, 빼기와 등록
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { load, scripts, plain, root } = require('./load.js');
const W = require('../tools/weekly.js');
const { handle, handleDrop } = require('../tools/register.js');
const files = scripts().filter((f) => f !== 'js/app.js');
const place = { location: { protocol: 'https:', hash: '', origin: 'https://example.test' } };
const AIN = load(files, place);
const R = AIN.register;
const NOW = Date.parse('2027-01-03T18:03:00+09:00');
const feed = (n, title, date = '2027-01-02') => ({ id: `y-${String(n).padStart(11, 'a')}`, kind: 'video', region: 'kr', date, org: '채널', title, url: '', yt: String(n).padStart(11, 'a') });
const choose = (items, over) => W.choose({ items, weekly: [], added: [], dropped: [], hidden: [], videos: [], ...over }, R, NOW);

// 모은 영상 목록을 넣어 사이트를 새로 불러온다.
function site(items, more = '') {
  const file = path.join(os.tmpdir(), `aitube-weekly-${process.pid}.js`);
  fs.writeFileSync(file, W.serialize({ at: '2027-01-03 18:03', items }) + more);
  try {
    const B = load(files.flatMap((f) => (f === 'data/added.js' ? [f, path.relative(root, file)] : [f])), place);
    B.state = B.store.create(null);
    return B;
  } finally { fs.unlinkSync(file); }
}
const draw = (B, hash) => { const r = B.core.route(hash); return String(B.views[r.name](r).body); };
const entry = (n, title, date) => W.entry(feed(n, title, date), R, '2027-01-03', 300);

test('제목 끝의 방송 날짜는 분류에 쓰지 않는다', () => {
  assert.equal(R.classify('AI 안경 판매 중단 (2027.01.01/뉴스투데이/MBC)').sure, false);
  assert.equal(R.classify('AI 새 소식 2027년 1월 3일').sure, false);
  assert.equal(R.classify('AI 2027, 초지능이 온다').week, 11);
  assert.equal(R.classify('AI의 무한 진화 [더 프롬프트+] EP.4').sure, false);
  assert.equal(R.classify('AI 금융서비스 시험 운영 추진').sure, false);
});
test('고르기: 주차가 분명한 한국어 새 영상만 주차마다 2편까지 고른다', () => {
  const got = choose([
    feed(1, 'AI 프롬프트 잘 쓰는 법'), feed(2, 'AI에게 질문하는 법'), feed(3, '좋은 프롬프트의 조건', '2027-01-01'), feed(4, '오늘의 브이로그'), feed(5, 'How prompts work'),
    feed(6, 'AI 환각 줄이기 #Shorts'), feed(7, '[🔴이슈] AI 환각 / 실시간 라이브'), feed(8, 'AI 환각 알아보기', '2026-11-01'), feed(9, '삼성, AI 로봇 공개'), feed(10, 'AI 간호 로봇, 병원에서 쓴다'),
    { ...feed(11, 'AI 프롬프트 기사'), kind: 'news' }
  ]);
  assert.deepEqual(got.map((x) => [Number(x.yt.replace(/a/g, '')), x.week]), [[1, 4], [2, 4], [10, 15]]);
});
test('고르기: 이미 있거나 교수자가 뺀 영상은 다시 넣지 않는다', () => {
  const x = feed(1, 'AI 프롬프트 잘 쓰는 법');
  ['weekly', 'added', 'dropped', 'videos'].forEach((k) => assert.equal(choose([x], { [k]: [{ yt: x.yt }] }).length, 0, k));
  assert.equal(choose([x], { hidden: [{ id: x.id }] }).length, 0);
});
test('바꾸기: 주차마다 가장 새로운 3편만 남긴다', () => {
  const old = [entry(1, '프롬프트 가', '2026-12-01'), entry(2, '프롬프트 나', '2026-12-20'), entry(3, '프롬프트 다', '2026-12-10'), entry(9, 'AI 환각', '2026-11-01')];
  const next = W.merge(old, [entry(4, '프롬프트 라'), entry(5, '프롬프트 마')]);
  assert.deepEqual(next.filter((x) => x.week === 4).map((x) => x.title), ['프롬프트 라', '프롬프트 마', '프롬프트 나']);
  assert.equal(next.filter((x) => x.week === 5).length, 1, '새 영상이 없는 주차는 그대로 둔다');
});
test('실행할 때: 일요일 예약이거나, 일요일을 건너뛰어 8일이 지났을 때만', () => {
  assert.equal(W.due('2027-01-02 10:00', NOW, true), true);
  assert.equal(W.due('2026-12-27 18:03', NOW, false), false);
  assert.equal(W.due('2026-12-26 18:00', NOW, false), true);
  assert.equal(W.due('', NOW, false), true);
});
test('쇼츠와 너무 긴 영상은 빼고, 길이를 모르면 모르는 대로 넣는다', async () => {
  const look = { 1: { short: true }, 2: { sec: 30 }, 3: { sec: 9000 }, 4: { sec: 600 }, 5: {} };
  const list = [1, 2, 3, 4, 5].map((n) => feed(n, `프롬프트 ${n}`));
  const got = await W.check(list, async (yt) => look[Number(yt.replace(/a/g, ''))]);
  assert.deepEqual(got.map((x) => x.sec), [600, 0]);
});
test('화면: 로드맵과 주차에 새 영상이 표시되고 영상 수에 들어간다', () => {
  const B = site([entry(1, 'AI 프롬프트 새 영상'), { ...entry(2, '프롬프트 길이 모름'), sec: 0 }]);
  const A = site([]);
  assert.equal(B.data.videos.length, A.data.videos.length + 2);
  const map = draw(B, '#/weeks');
  assert.match(map, /AI 프롬프트 새 영상<\/a>[\s\S]{0,40}class="new">새 영상/);
  assert.match(map, /매주 일요일[\s\S]*2027\. 01\. 03/);
  assert.match(draw(B, '#/week/4'), /새로 모은 영상[\s\S]*자동으로 모은/);
  assert.doesNotMatch(draw(A, '#/week/4'), /새로 모은 영상/);
  B.state.watch('v-wk-aaaaaaaaaa2', 10, 1);
  ['home', 'weeks', 'week/4', 'topics', 'history', 'my', 'watch/v-wk-aaaaaaaaaa2'].forEach((p) => assert.doesNotMatch(draw(B, `#/${p}`), /undefined|NaN|Infinity|>0:00</, p));
  assert.match(draw(B, '#/watch/v-wk-aaaaaaaaaa1'), /검토하지 않았습니다/);
});
test('교수자가 새 영상을 빼거나 추천 영상으로 등록할 수 있다', async () => {
  const x = entry(1, 'AI 프롬프트 새 영상');
  const B = site([x]);
  const issue = (action, item) => ({ title: R.issueTitle(action, x.title), body: new URL(R.issueUrl('a/b', action, item)).searchParams.get('body') });
  const cut = handleDrop([], issue('remove', { yt: x.yt, title: x.title }), B, '2027-01-04');
  assert.equal(cut.ok, true, cut.text);
  const gone = site([x], `AIN.data.dropped = ${JSON.stringify(cut.list)};`);
  assert.ok(!gone.data.videos.some((v) => v.yt === x.yt));
  const add = await handle([], issue('add', R.clean({ ...x }, B.data).item), B, async () => ({}), '2027-01-04');
  assert.equal(add.ok, true, add.text);
  const both = site([x], `AIN.data.added = ${JSON.stringify(add.list)};`).data.videos.filter((v) => v.yt === x.yt);
  assert.deepEqual(Array.from(both, (v) => v.id), [`v-yt-${x.yt}`]);
});
test('지금 저장된 새 영상은 모두 형식에 맞는다', () => {
  const now = load(['data/site.js', 'data/weekly.js']).data.weekly;
  now.items.forEach((x) => { assert.match(x.yt, /^[\w-]{11}$/); assert.ok(x.title && x.channel && x.week >= 1 && x.week <= 15 && AIN.data.site.topics[x.topic], x.yt); });
});
test('자동으로 모은 영상은 "이미 있는 영상"으로 막지 않고 추천 영상으로 등록할 수 있다', () => {
  const B = site([entry(1, 'AI 프롬프트 새 영상')]);
  assert.equal(R.taken(B.data.videos, 'aaaaaaaaaa1'), undefined);
  const first = B.data.videos.find((v) => !v.auto);
  assert.equal(R.taken(B.data.videos, first.yt).id, first.id);
});
test('새 영상이 교체되거나 추천 영상이 되어도 학생이 적은 노트는 남는다', () => {
  const [a, b] = [entry(1, '프롬프트 지난 영상'), entry(2, '프롬프트 등록한 영상')];
  const old = { at: '2026-12-27 18:03', items: [a, b] };
  const next = W.renew(old, [], { added: [b], dropped: [], hidden: [] });
  assert.deepEqual([next.items.map((x) => x.yt), next.past.map((x) => x.yt)], [[a.yt], [b.yt]]);
  const rest = W.renew({ items: [], past: [{ yt: a.yt, title: a.title, channel: a.channel }] }, [], { added: [], dropped: [], hidden: [] });
  assert.equal(rest.past.length, 1, '지난 기록은 계속 둔다');
  const B = site([], `AIN.data.weekly.past = ${JSON.stringify([a, b])}; AIN.data.added = ${JSON.stringify([{ ...b, week: 4 }])};`);
  B.state.setVideoNote(`v-wk-${a.yt}`, '지난 노트');
  B.state.setVideoNote(`v-wk-${b.yt}`, '등록 전 노트');
  const notes = draw(B, '#/notes');
  assert.match(notes, /지난 노트/);
  assert.match(notes, /등록 전 노트/);
  assert.match(notes, new RegExp(`href="https://www.youtube.com/watch\\?v=${a.yt}"`));
});
test('바꾸기: 교수자가 뺀 영상은 자리를 차지하지 않고, 지난 영상은 다시 고르지 않는다', () => {
  const four = [1, 2, 3, 4].map((n) => entry(n, `프롬프트 ${n}`, `2026-12-2${9 - n}`));
  const next = W.renew({ items: four.slice(0, 3) }, [four[3]], { added: [], dropped: [{ yt: four[0].yt }], hidden: [{ id: `y-${four[1].yt}` }] });
  assert.deepEqual(next.items.map((x) => x.yt), [four[2].yt, four[3].yt]);
  assert.equal(choose([feed(1, 'AI 프롬프트 잘 쓰는 법')], { past: [{ yt: feed(1, '').yt }] }).length, 0);
});
test('로드맵 카드: 주차마다 5편만 먼저 보이고 나머지는 "더 볼 영상"에 접힌다', () => {
  const pick = { ...entry(7, '프롬프트 교수 추천'), week: 4 };
  const loose = { ...entry(8, '주차 없는 추천'), week: 0, topic: 'basics' };
  const B = site([entry(1, 'AI 프롬프트 새 영상')], `AIN.data.added = ${JSON.stringify([pick, loose])};`);
  const cards = draw(B, '#/weeks').split('<li class="week-card">').slice(1);
  assert.equal(cards.length, 15);
  cards.forEach((card, i) => {
    const w = B.data.weeks[i];
    const total = B.ui.weekVideos(w).length;
    const [top, more = ''] = card.split('<details');
    const count = (text) => (text.match(/href="#\/watch\//g) || []).length;
    assert.equal(count(top), Math.min(5, total), `${w.n}주`);
    assert.equal(count(more), Math.max(0, total - 5), `${w.n}주`);
    if (total > 5) assert.match(more, new RegExp(`더 볼 영상 ${total - 5}편`));
  });
  assert.doesNotMatch(cards[0].split('<details')[0].slice(0, 700), /주차 없는 추천/, '주차를 정하지 않은 추천은 맨 위로 올리지 않는다');
  const [top, more] = cards[3].split('<details');
  assert.match(top, /<ul><li class=""><a [^>]*>프롬프트 교수 추천/, '교수 추천이 맨 위');
  assert.match(more, /<summary>더 볼 영상[^<]*<span class="new">새 영상/, '접힌 곳에 새 영상이 있으면 알린다');
});
