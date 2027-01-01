// 메뉴, 국내외 AI 동향, 학습 도구, 업데이트 단추, 내 컴퓨터용 서버
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { load, scripts, root } = require('./load.js');
const { createServer } = require('../tools/serve.js');
const AIN = load(scripts().filter((f) => f !== 'js/app.js'), { location: { protocol: 'https:', hash: '', origin: 'https://example.test' } });
AIN.state = AIN.store.create(null);
const page = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

test('메뉴에서 새 자료와 용어집을 뺐고, 예전 새 자료 주소는 동향으로 이어진다', () => {
  assert.doesNotMatch(page, /새 자료|용어집/);
  assert.equal(AIN.views.latest().title, '국내외 AI 동향');
  assert.equal(AIN.views.glossary, undefined);
});
test('업데이트 단추는 동향 화면에만 하나 있다', () => {
  [['home', 0], ['news', 1]].forEach(([name, n]) => assert.equal((String(AIN.views[name]().body).match(/data-update/g) || []).length, n, name));
});
test('홈에는 동향 소식을 두지 않는다', () => assert.doesNotMatch(String(AIN.views.home().body), /국내외 AI 동향/));
test('업데이트 안내: 바로 모으지 못하면 영상을 모은 때를 밝힌다', () => {
  const say = (x) => AIN.news.message({ all: false, added: 0, fileOk: true, at: '2026-12-25 11:19', ...x });
  assert.equal(say({ all: true, added: 3 }), '새 영상 3편을 추가했습니다.');
  assert.match(say({}), /2026-12-25 11:19에 모은/);
  assert.match(say({ fileOk: false }), /인터넷 연결/);
});
test('동향 화면은 영상만 다루고 자료 종류를 고르는 칸이 없다', () => {
  const body = String(AIN.views.news().body);
  assert.doesNotMatch(body, /자료 종류|뉴스|논문|정책|연구|영상만 보기/);
  assert.match(body, /국내외 AI 관련 영상을 최신순으로/);
});
test('학습 도구: 문헌 데이터베이스 없이 AI 연구 도구가 묶음마다 있다', () => {
  const ids = AIN.data.toolGroups.flatMap((g) => g.tools);
  assert.equal(new Set(ids).size, ids.length);
  ids.forEach((id) => assert.equal((AIN.data.resources.find((r) => r.id === id) || {}).type, 'tool', id));
  const body = String(AIN.views.tools().body);
  assert.doesNotMatch(body, /PubMed|MeSH|RISS|KCI|JBI/);
  assert.doesNotMatch(body, /번역하고 다듬기|AI 배우기|DeepL|파파고|Paperpal|K-MOOC/);
  ['Consensus', 'Elicit', 'DBpia AI', 'ResearchRabbit'].forEach((x) => assert.ok(body.includes(x), x));
});
test('서버: 사이트 파일만 내주고, 전용 머리글이 있는 요청만 한 번 모은다', async (t) => {
  let count = 0;
  const server = createServer(async () => { count += 1; await new Promise((r) => setTimeout(r, 50)); return { added: 1 }; });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => server.close());
  const at = (p, o) => fetch(`http://127.0.0.1:${server.address().port}${p}`, o);
  const post = { method: 'POST', headers: { 'x-aitube': '1' } };
  assert.equal((await at('/')).status, 200);
  for (const p of ['/tools/update.js', '/.claude/launch.json', '/js/..%2fREADME.md', '/README.md']) assert.equal((await at(p)).status, 404, p);
  assert.equal((await at('/update', { method: 'POST' })).status, 403);
  const both = await Promise.all([at('/update', post), at('/update', post)]);
  assert.deepEqual([both[0].status, both[1].status, count], [200, 200, 1]);
});
test('서버: 모으기에 실패하면 오류를 알린다', async (t) => {
  const server = createServer(async () => { throw new Error('시험용 실패'); });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => server.close());
  t.mock.method(console, 'error', () => {});
  assert.equal((await fetch(`http://127.0.0.1:${server.address().port}/update`, { method: 'POST', headers: { 'x-aitube': '1' } })).status, 502);
});
test('15주 로드맵에는 퀴즈 단추가 없다', () => assert.doesNotMatch(String(AIN.views.weeks().body), /#\/quiz\//));
test('푸터에 저작권 문구가 있다', () => {
  const footer = page.match(/<footer[\s\S]*<\/footer>/)[0];
  ['© 2026 제프리 교수 · 청암대학교 간호학과. All rights reserved.', '소개된 영상의 저작권은 각 제작자와 채널에 있으며, 영상은 YouTube에서 재생됩니다.'].forEach((x) => assert.ok(footer.includes(x), x));
});
test('왼쪽 메뉴에 추천 영상이 있고 등록 칸은 그 화면 안에 있다', () => {
  const menu = page.match(/<nav id="menu"[\s\S]*?<\/nav>/)[0];
  assert.match(menu, /href="#\/picks"[^>]*title="추천 영상"/);
  assert.doesNotMatch(page.match(/<footer[\s\S]*<\/footer>/)[0], /등록/);
  assert.match(String(AIN.views.picks().body), /영상 등록하기 \(교수자용\)/);
});
test('홈 위쪽에는 주차 영상 단추를 두지 않는다', () => assert.doesNotMatch(String(AIN.views.home().body), /주 영상 보기/));
test('사이트 안내 화면과 메뉴가 없다', () => { assert.equal(AIN.views.about, undefined); assert.doesNotMatch(page, /사이트 안내/); });
test('푸터에 생성형 AI 활용을 밝힌다', () => assert.match(page, /<footer[\s\S]*생성형 AI의 도움을 받아 만들었습니다[\s\S]*<\/footer>/));
test('홈 배너의 수집일은 최신 동향이 아니라 15주 로드맵 영상을 모은 날이다', () => {
  const home = (weekly) => { const B = load(scripts().filter((f) => f !== 'js/app.js'), { location: { protocol: 'https:', hash: '', origin: 'https://example.test' } }); B.state = B.store.create(null); B.data.weekly = weekly; B.data.latest = { at: '2027-01-08 10:00', items: [] }; return String(B.views.home().body); };
  assert.match(home({ at: '2027-01-03 18:10', items: [] }), /<header class="hero">[\s\S]*최종 영상 수집일: <time datetime="2027-01-03">2027\. 01\. 03<[\s\S]*<\/header>/);
  assert.doesNotMatch(home({ at: '', items: [] }), /최종 영상 수집일/);
});
test('없어진 기능을 안내하지 않는다: 저장은 읽을 자료와 학습 도구에서 한다', () => assert.doesNotMatch(String(AIN.views.my().body), /최신 동향이나/));
test('수집이 실패해도 영상 등록과 배포는 멈추지 않는다', () => {
  const yml = require('node:fs').readFileSync(require('node:path').join(__dirname, '../.github/workflows/update.yml'), 'utf8');
  assert.equal((yml.match(/continue-on-error: true\n\s+run: node tools\/(update|weekly)\.js/g) || []).length, 2);
});
test('최신 동향은 여러 칸으로 놓이는 카드이고, 줄인 단추에도 전체 이름이 있다', () => {
  const B = load(scripts().filter((f) => f !== 'js/app.js'), { FormData: function () { return []; }, location: { protocol: 'https:', hash: '', origin: 'https://example.test' } });
  B.state = B.store.create(null);
  B.data.latest = { at: '2027-01-01 10:00', items: [{ id: 'y-AAAAAAAAAA1', kind: 'video', region: 'kr', date: '2027-01-01', org: '채널', title: '제목', url: 'https://www.youtube.com/watch?v=AAAAAAAAAA1', yt: 'AAAAAAAAAA1' }] };
  const out = { innerHTML: '' };
  const stub = { addEventListener() {} };
  const parts = { 'form.filters': stub, '.results': out, '.count': {}, '[data-update]': stub };
  B.views.news().mount({ querySelector: (q) => parts[q] });
  assert.match(out.className, /\bvideo-grid\b/, '추천 영상과 같은 카드 틀');
  assert.doesNotMatch(out.className, /feed-grid/);
  assert.match(out.innerHTML, /<article class="video">/);
  assert.match(out.innerHTML, /aria-label="추천 영상으로 등록"[^>]*>[\s\S]*추천 등록/);
});
