// 영상 등록: 주소 읽기, 자동 분류, 입력 검사, GitHub 요청 처리
const test = require('node:test');
const assert = require('node:assert/strict');
const { load, scripts, plain } = require('./load.js');
const { serialize, wanted, handle, handleFeed, target } = require('../tools/register.js');
const files = scripts().filter((f) => f !== 'js/app.js');
const place = { location: { protocol: 'https:', hash: '', origin: 'https://example.test' } };
const AIN = load(files, place);
AIN.state = AIN.store.create(null);
const R = AIN.register;
const good = { yt: 'abcdefghij1', title: '새 영상', channel: '채널', sec: 200, topic: 'privacy', week: 12, level: '입문', lang: 'ko', summary: '', ask: '' };
const issue = (action, item, title) => ({ number: 1, title: title || R.issueTitle(action, item.title), body: new URL(R.issueUrl('a/b', action, item)).searchParams.get('body') });
const exists = async () => ({ channel: '진짜 채널' });

test('여러 모양의 유튜브 주소에서 영상 번호를 꺼내고 다른 주소는 거른다', () => {
  const id = 'x1vuS1iIVpk';
  [`https://www.youtube.com/watch?v=${id}`, `https://youtu.be/${id}?si=abc`, `https://m.youtube.com/watch?app=desktop&v=${id}&t=10s`, `https://youtube.com/shorts/${id}`, `youtube.com/live/${id}?x=1`, ` https://www.youtube.com/embed/${id} `]
    .forEach((u) => assert.equal(R.videoId(u), id, u));
  ['', 'https://evil.com/watch?v=x1vuS1iIVpk', 'https://youtube.com.evil.com/watch?v=x1vuS1iIVpk', 'https://www.youtube.com/@channel', 'https://www.youtube.com/playlist?list=PL123456789012', 'https://youtu.be/short', 'javascript:alert(1)']
    .forEach((u) => assert.equal(R.videoId(u), '', u));
});
test('제목으로 주제와 주차를 고르고, 모르면 모른다고 한다', () => {
  [['병원 환자 개인정보 유출 사고', 'privacy', 12], ['생성형 AI의 할루시네이션, 왜 생길까', 'evidence', 5], ['AI 이미지 저작권은 누구에게?', 'ethics', 10], ['간호사를 돕는 병동 로봇', 'practice', 15],
    ['챗GPT 프롬프트 잘 쓰는 법', 'learning', 4], ['AI 기본법 시행, 무엇이 바뀌나', 'policy', 14], ['What is AGI?', 'future', 11], ['Reimagining Nursing Education', 'practice', 15], ['스마트안경 사생활 침해 논란', 'privacy', 12], ['AI ethics in nursing and midwifery', 'ethics', 13], ['대학생을 위한 발표 PPT 만들기', 'learning', 9],
    ['병원 노린 랜섬웨어 해킹', 'hacking', 12], ['AI 보이스피싱 주의보', 'hacking', 12], ['프롬프트 인젝션이란?', 'hacking', 12], ['How hackers trick AI', 'hacking', 12]]
    .forEach(([title, topic, week]) => { const c = R.classify(title); assert.deepEqual([c.topic, c.week], [topic, week], title); });
  ['대학생 AI 해커톤 현장', '해커스 토익 공부법', 'Nursing hackathon 2026'].forEach((t) => assert.notEqual(R.classify(t).topic, 'hacking', t));
  assert.equal(R.classify('Gemini Canvas 써 보기').sure, false, 'canvas는 캔바가 아니다');
  const none = R.classify('오늘의 브이로그');
  assert.deepEqual([none.sure, none.week], [false, 0]);
  assert.equal(R.classify('How AI works').lang, 'en');
});
test('분류가 이미 있는 영상의 주제와 대체로 같다', () => {
  const videos = AIN.data.videos.filter((v) => !v.pick);
  const same = videos.filter((v) => R.classify(v.title).topic === v.topic).length;
  assert.ok(same / videos.length >= 0.8, `${same}/${videos.length}`);
});
test('등록할 값은 형식을 검사하고 빈 소개와 질문은 채운다', () => {
  const ok = R.clean(good, AIN.data);
  assert.equal(ok.errors.length, 0);
  assert.ok(ok.item.summary && ok.item.ask === R.ASK.privacy);
  [{ yt: '../../x' }, { title: '  ' }, { sec: 0 }, { sec: '200' }, { topic: 'constructor' }, { week: 16 }, { week: 1.5 }, { level: '최고' }, { lang: 'xx' }].forEach((bad) =>
    assert.equal(R.clean({ ...good, ...bad }, AIN.data).errors.length, 1, JSON.stringify(bad)));
  [null, 'x', []].forEach((x) => assert.ok(R.clean(x, AIN.data).errors.length));
  assert.equal(R.clean({ ...good, title: 'ㄱ'.repeat(500) }, AIN.data).item.title.length, R.LIMIT.title);
  assert.equal(R.clean({ ...good, title: '첫 줄\n```\u0000끝' }, AIN.data).item.title, '첫 줄 ``` 끝');
});
test('요청 주소를 다시 읽으면 같은 내용이고 너무 길지 않다', () => {
  const item = plain(R.clean({ ...good, title: '```json {"a":1} ``` 제목', summary: '가'.repeat(200), ask: '나'.repeat(150) }, AIN.data).item);
  const back = issue('add', item);
  assert.deepEqual(plain(R.readIssue(back.title, back.body)), { action: 'add', item });
  assert.ok(R.issueUrl('jp5678/AITube', 'add', item).length < 8000);
  assert.equal(R.readIssue('다른 글', back.body), null);
  assert.equal(R.readIssue(back.title, '```json\n{망가짐\n```'), null);
});
test('저장소 주인의 등록 요청만 오래된 순서로 고른다', () => {
  const x = (number, login, title, extra) => ({ number, title, user: { login }, ...extra });
  const list = [x(5, 'me', '[영상 등록] b'), x(2, 'me', '[영상 빼기] a'), x(3, 'other', '[영상 등록] c'), x(4, 'me', '질문'), x(1, 'me', '[영상 등록] d', { pull_request: {} })];
  assert.deepEqual(wanted(list, 'me', Object.values(R.TITLE)).map((i) => i.number), [2, 5]);
});
test('요청을 반영한다: 추가, 중복, 없는 영상, 빼기', async () => {
  const add = await handle([], issue('add', good), AIN, exists, '2026-12-26');
  assert.ok(add.ok);
  assert.deepEqual([add.list[0].channel, add.list[0].added], ['진짜 채널', '2026-12-26']);
  assert.equal((await handle(add.list, issue('add', good), AIN, exists, '2026-12-26')).ok, false, '두 번 등록');
  assert.equal((await handle([], issue('add', { ...good, yt: AIN.data.videos.find((v) => !v.pick).yt }), AIN, exists, '2026-12-26')).ok, false, '원래 있던 영상');
  assert.equal((await handle([], issue('add', good), AIN, async () => ({ missing: true }), '2026-12-26')).ok, false, '없는 영상');
  assert.equal((await handle([], issue('add', { ...good, sec: -1 }), AIN, exists, '2026-12-26')).ok, false, '잘못된 값');
  assert.equal((await handle(add.list, issue('remove', good), AIN, exists, '2026-12-26')).list.length, 0);
  assert.equal((await handle([], issue('remove', good), AIN, exists, '2026-12-26')).ok, false);
});
test('저장한 영상이 주차, 홈, 시청 화면에 안전하게 나온다', () => {
  const fs = require('node:fs');
  const file = `${require('node:os').tmpdir()}/aitube-added-${process.pid}.js`;
  const title = '</script><img src=x onerror=alert(1)>';
  const { item } = R.clean({ ...good, title, lang: 'en' }, AIN.data);
  fs.writeFileSync(file, serialize([{ ...plain(item), added: '2026-12-26' }]));
  try {
    const path = require('node:path');
    const B = load(files.map((f) => (f === 'data/added.js' ? path.relative(require('./load.js').root, file) : f)), place);
    B.state = B.store.create(null);
    const id = `v-yt-${good.yt}`;
    assert.equal(B.data.weeks[11].videos.at(-1), id);
    [B.views.home(), B.views.watch({ arg: id, query: {} }), B.views.week({ arg: '12', query: {} }), B.views.picks()].forEach((v) => {
      const body = String(v.body);
      assert.ok(body.includes('&lt;img src=x'), v.title);
      assert.doesNotMatch(body, /<img src=x|undefined|NaN|조회수 0회/);
    });
    assert.match(String(B.views.home().body), /<h2>추천 영상/);
    assert.match(String(B.views.watch({ arg: id, query: {} }).body), /영어 음성/);
  } finally { fs.unlinkSync(file); }
});
test('지금 등록된 영상도 모두 형식에 맞는다', () => {
  AIN.data.added.forEach((x) => { assert.equal(R.clean(x, AIN.data).errors.length, 0, x.yt); assert.match(x.added, /^\d{4}-\d{2}-\d{2}$/); });
});
test('최신 동향의 영상마다 등록 단추가 있고, 누르면 링크가 채워진다', () => {
  const root = { innerHTML: '' };
  // 날마다 바뀌는 수집 자료가 아니라 정해 둔 자료로 확인한다. 그래야 수집 결과 때문에 배포가 멈추지 않는다.
  const items = ['AAAAAAAAAA1', 'AAAAAAAAAA2'].map((yt) => ({ id: `y-${yt}`, kind: 'video', region: 'kr', date: '2026-12-25', org: '채널', title: yt, url: `https://www.youtube.com/watch?v=${yt}`, yt }));
  const parts = { 'form.filters': { addEventListener() {} }, '.results': root, '.count': {}, '[data-update]': { addEventListener() {} } };
  const B = load(files, { ...place, FormData: function () { return []; } });
  B.state = B.store.create(null);
  B.data.latest = { at: '2026-12-25 06:00', items };
  B.views.news().mount({ querySelector: (q) => parts[q] });
  const known = new Set(B.data.videos.map((v) => v.yt));
  const links = [...root.innerHTML.matchAll(/href="#\/picks\?yt=([\w-]{11})"/g)].map((m) => m[1]);
  assert.deepEqual([...links].sort(), Array.from(items, (x) => x.yt).filter((yt) => !known.has(yt)).sort());
  assert.ok(links.length > 0);
  const body = String(AIN.views.picks(AIN.core.route(`#/picks?yt=${links[0]}`)).body);
  assert.match(body, new RegExp(`value="https://youtu.be/${links[0]}"`));
  assert.match(body, /<details class="register" open>/);
  const bad = String(AIN.views.picks(AIN.core.route('#/picks?yt=%22%3E%3Cimg')).body);
  assert.match(bad, /name="url"[^>]*value=""/);
});
test('모든 영상이 한 주차 이상에 있고, 더 볼 영상은 필수 영상과 겹치지 않는다', () => {
  const { weeks, videos } = AIN.data;
  const all = new Set(weeks.flatMap((w) => [...w.videos, ...w.more]));
  assert.deepEqual(Array.from(videos).filter((v) => !all.has(v.id)).map((v) => v.id), []);
  const main = new Set(weeks.flatMap((w) => w.videos));
  weeks.forEach((w) => w.more.forEach((id) => assert.ok(!main.has(id), id)));
  const place = (id) => weeks.find((w) => w.more.includes(id)).n;
  assert.deepEqual(['v-pubmed-short', 'v-f-normal', 'v-tedx-ethics', 'v-mfds-trial', 'v-sepsis-forum'].map(place), [7, 11, 13, 14, 15]);
  Array.from(videos).filter((v) => v.id.startsWith('v-h-')).forEach((v) => assert.equal(place(v.id), 12, v.id));
  Object.keys(AIN.data.site.topics).forEach((topic) => assert.ok(R.weekOf({ title: '?', topic }) >= 1, topic));
  assert.equal(R.weekOf({ title: 'PubMed 검색', topic: 'evidence', week: 3 }), 3);
});
const NEWS = { id: 'https://example.com/a?b=1&c=2', kind: 'news', region: 'kr', date: '2026-12-25', org: '매체', title: '<b>광고</b> 소식', url: 'https://example.com/a?b=1&c=2' };
test('동향 소식 빼기와 되돌리기 요청을 반영한다', () => {
  const ask = (action, x) => issue(action, x);
  const cut = handleFeed([], ask('hide', NEWS), R, '2026-12-26');
  assert.deepEqual([cut.ok, plain(cut.list)], [true, [{ id: NEWS.id, title: NEWS.title, added: '2026-12-26' }]]);
  assert.equal(handleFeed(cut.list, ask('hide', NEWS), R, '2026-12-26').ok, false, '두 번 빼기');
  const back = handleFeed(cut.list, ask('show', NEWS), R, '2026-12-26');
  assert.deepEqual([back.ok, back.list.length], [true, 0]);
  assert.equal(handleFeed([], ask('show', NEWS), R, '2026-12-26').ok, false, '뺀 적 없는 소식');
  [{ id: 'javascript:alert(1)' }, { id: 'y-short' }, { id: 7 }, { id: `https://a.kr/${'a'.repeat(600)}` }, { title: ' ' }].forEach((bad) =>
    assert.equal(handleFeed([], ask('hide', { ...NEWS, ...bad }), R, '2026-12-26').ok, false, JSON.stringify(bad)));
  assert.equal(handleFeed([], { title: '[동향 빼기] x', body: '' }, R, '2026-12-26').ok, false);
  assert.deepEqual(['hide', 'show', 'add', 'remove'].map((a) => target(ask(a, good), [good], R)), ['hidden', 'hidden', 'added', 'added']);
  assert.equal(target(ask('remove', good), [], R), 'dropped', '직접 등록하지 않은 영상');
  assert.equal(target({ title: '[영상 빼기] x', body: '```json\nnull\n```' }, [good], R), 'dropped');
});
const CLIP = { ...NEWS, id: 'y-AAAAAAAAAA1', yt: 'AAAAAAAAAA1', kind: 'video', url: 'https://www.youtube.com/watch?v=AAAAAAAAAA1' };
test('뺀 영상은 다시 모아도 동향에 나오지 않고 되돌릴 수 있다', () => {
  const vm = require('node:vm');
  const saved = vm.runInNewContext(`var window = {}, AIN = {}; ${serialize([{ id: CLIP.id, title: CLIP.title, added: '2026-12-26' }], 'hidden').replace('window.AIN = window.AIN || {};', '')} AIN.data.hidden`);
  const out = { innerHTML: '' };
  const stub = { addEventListener() {} };
  const parts = { 'form.filters': stub, '.results': out, '.count': {}, '[data-update]': stub };
  const B = load(files, { ...place, FormData: function () { return []; } });
  B.state = B.store.create(null);
  B.data.latest = { at: '2026-12-25 06:00', items: [CLIP, { ...CLIP, id: 'y-BBBBBBBBBB2', yt: 'BBBBBBBBBB2', title: '남는 소식' }, { ...NEWS, title: '기사' }] };
  B.data.hidden = plain(saved);
  const view = B.views.news();
  view.mount({ querySelector: (q) => parts[q] });
  assert.ok(out.innerHTML.includes('남는 소식'));
  assert.ok(!out.innerHTML.includes('광고') && !out.innerHTML.includes('기사'));
  assert.equal((out.innerHTML.match(/<span>빼기</g) || []).length, 1, '남은 영상에만 단추가 있다');
  assert.match(String(view.body), /&lt;b&gt;광고&lt;\/b&gt; 소식<\/span>[\s\S]*되돌리기/);
});
test('지금 모은 소식은 모두 뺄 수 있고, 저장된 목록은 형식에 맞는다', () => {
  [...AIN.data.latest.items, ...AIN.data.hidden].forEach((x) => assert.equal(R.cleanFeed(x).errors.length, 0, x.id));
});
