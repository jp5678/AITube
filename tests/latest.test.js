const test = require('node:test');
const assert = require('node:assert/strict');
const { load, plain } = require('./load.js');
const { parseRss, parseYoutube, pick, serialize } = require('../tools/feeds.js');
const AIN = load(['data/site.js', 'js/latest.js']);
const L = AIN.latest;
const item = (id, date, kind = 'news') => ({ id, kind, region: 'kr', date, org: '매체', title: id, url: `https://example.test/${id}` });

test('RSS: 제목, 주소, 한국 날짜를 읽고 잘못된 항목은 버린다', () => {
  const xml = `<rss><item><title><![CDATA[간호 &amp; AI]]></title><link>https://a.test/1</link><pubDate>2026-12-25 10:54:02</pubDate></item>
    <item><title>AI Nurses &#8217;26</title><link>https://a.test/2</link><pubDate>Wed, 23 Dec 2026 20:50:22 -0800</pubDate></item>
    <item><title>나쁜 주소</title><link>javascript:alert(1)</link><pubDate>2026-12-25 10:54:02</pubDate></item><item><title>날짜 없음</title><link>https://a.test/3</link></item></rss>`;
  assert.deepEqual(parseRss(xml, { name: '매체', region: 'kr' }).map((x) => [x.title, x.url, x.date, x.org]), [['간호 & AI', 'https://a.test/1', '2026-12-25', '매체'], ['AI Nurses ’26', 'https://a.test/2', '2026-12-24', '매체']]);
});
test('YouTube 채널: 영상 번호와 제목을 읽는다', () => {
  const xml = '<feed><title>TED</title><entry><yt:videoId>LQg9BIJgdZU</yt:videoId><title>AI &amp; care</title><published>2026-12-24T18:00:01+00:00</published></entry><entry><yt:videoId>bad</yt:videoId><title>x</title><published>2026-12-24T18:00:01+00:00</published></entry></feed>';
  assert.deepEqual(parseYoutube(xml, { name: 'TED', region: 'int' }), [{ id: 'y-LQg9BIJgdZU', kind: 'video', region: 'int', date: '2026-12-25', org: 'TED', title: 'AI & care', url: 'https://www.youtube.com/watch?v=LQg9BIJgdZU', yt: 'LQg9BIJgdZU' }]);
});
test('거르기: 제목에 AI가 있는 소식만 남긴다', () => {
  const titles = ['AI로 간호기록 작성', 'AIDS response stalls', 'AI 칩 수출 규제', '초지능 AI, 인류 멸종 경고', '병원 신축'];
  const got = (need) => pick(titles.map((title) => ({ title })), need).map((x) => x.title);
  assert.deepEqual(got('ai'), ['AI로 간호기록 작성', 'AI 칩 수출 규제', '초지능 AI, 인류 멸종 경고']);
  assert.equal(got('all').length, 5);
});
test('PubMed 응답을 논문 목록으로 바꾼다', () => {
  const json = { result: { uids: ['1', '2'], 1: { uid: '1', title: 'AI in nursing.', source: 'Nurs Rep', articleids: [{ idtype: 'doi', value: '10.1/x' }], history: [{ pubstatus: 'entrez', date: '2026/12/24 10:43' }] }, 2: { uid: '2', error: 'cannot get' } } };
  assert.deepEqual(plain(L.papers(json)), [{ id: 'p-1', kind: 'paper', region: 'int', date: '2026-12-24', org: 'Nurs Rep', title: 'AI in nursing', url: 'https://pubmed.ncbi.nlm.nih.gov/1/', doi: '10.1/x' }]);
  assert.deepEqual(plain(L.papers({})), []);
});
test('합치기: 중복과 오래된 자료를 빼고 최신순으로 놓는다', () => {
  const old = [item('a', '2026-12-01'), item('old', '2026-08-01')];
  const got = L.merge(old, [item('a', '2026-12-01'), item('b', '2026-12-20'), item('future', '2027-05-01')], '2026-12-25');
  assert.deepEqual(plain(got).map((x) => x.id), ['b', 'a']);
  assert.equal(old.length, 2);
  const many = Array.from({ length: 200 }, (_, i) => ({ ...item(`n${i}`, '2026-12-20'), org: `매체${i % 10}` }));
  assert.equal(L.merge([], many, '2026-12-25').length, 80);
  assert.equal(L.merge([], many.map((x) => ({ ...x, org: '한 매체' })), '2026-12-25').length, 12);
});
test('PubMed를 불러와 새 논문만 추가하고, 실패하면 오류를 알린다', async () => {
  const pages = [{ esearchresult: { idlist: ['7'] } }, { result: { uids: ['7'], 7: { uid: '7', title: 'T', source: 'S', history: [{ pubstatus: 'entrez', date: '2026/12/24 01:00' }] } } }];
  const calls = [];
  const ok = await L.fetchPapers(async (url) => { calls.push(url); return { ok: true, json: async () => pages[calls.length - 1] }; });
  assert.equal(ok[0].id, 'p-7');
  assert.ok(calls.every((u) => u.startsWith('https://eutils.ncbi.nlm.nih.gov/')));
  await assert.rejects(L.fetchPapers(async () => ({ ok: false, status: 429 })), /429/);
});
test('저장 파일: 제목에 어떤 글자가 있어도 그대로 되읽힌다', () => {
  const data = { at: '2026-12-25 11:00', items: [{ ...item('x', '2026-12-25'), title: '</script>"\'\u2028`${1}' }] };
  const vm = require('node:vm');
  const box = vm.createContext({ AIN: { data: {} } });
  const text = serialize(data);
  vm.runInContext(text, box);
  assert.deepEqual(plain(box.AIN.data.latest), data);
  assert.doesNotMatch(text, /<\/script>/);
});
