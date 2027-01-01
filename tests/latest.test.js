const test = require('node:test');
const assert = require('node:assert/strict');
const { load, plain } = require('./load.js');
const { parseYoutube, pick, serialize, plainTitle } = require('../tools/feeds.js');
const AIN = load(['data/site.js', 'js/latest.js']);
const L = AIN.latest;
const item = (id, date, kind = 'video') => ({ id, kind, region: 'kr', date, org: '매체', title: id, url: `https://example.test/${id}` });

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
test('합치기: 중복과 오래된 자료를 빼고 최신순으로 놓는다', () => {
  const old = [item('a', '2026-12-01'), item('old', '2026-08-01')];
  const got = L.merge(old, [item('a', '2026-12-01'), item('b', '2026-12-20'), item('future', '2027-05-01')], '2026-12-25');
  assert.deepEqual(plain(got).map((x) => x.id), ['b', 'a']);
  assert.equal(old.length, 2);
  const many = Array.from({ length: 200 }, (_, i) => ({ ...item(`n${i}`, '2026-12-20'), org: `매체${i % 10}` }));
  assert.equal(L.merge([], many, '2026-12-25').length, 45);
  assert.deepEqual(plain(L.merge([item('n', '2026-12-20', 'news')], [item('p', '2026-12-20', 'paper'), item('v', '2026-12-20')], '2026-12-25')).map((x) => x.id), ['v'], '영상만 남긴다');
  assert.equal(L.merge([], many.map((x) => ({ ...x, org: '한 매체' })), '2026-12-25').length, 12);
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
test('제목: 글자색 같은 꾸밈 코드는 지우고 글자로 쓴 꺾쇠는 남긴다', () => {
  const one = (title) => `<entry><yt:videoId>LQg9BIJgdZU</yt:videoId><title>${title}</title><published>2026-12-24T18:00:01+00:00</published></entry>`;
  const titles = ['<![CDATA[<font color="#007BFF">[신년특집]</font>AI와 <b>간호</b>]]>', '&lt;FONT color=#007BFF&gt;[특집]&lt;/FONT&gt; AI'];
  assert.deepEqual(parseYoutube(titles.map(one).join(''), { name: '채널', region: 'kr' }).map((x) => x.title), ['[신년특집] AI와 간호', '[특집] AI']);
  ['<AI 시대> 간호의 길', 'AI 비용 < 편익, 효과 > 위험', '<Big AI>를 읽다'].forEach((t) => assert.equal(plainTitle(t), t));
});
test('저장된 자료는 모두 영상이고 제목에 꾸밈 코드가 없다', () => {
  load(['data/site.js', 'data/latest.js']).data.latest.items.forEach((x) => { assert.equal(x.kind, 'video', x.id); assert.equal(plainTitle(x.title), x.title, x.id); });
  assert.ok(require('../tools/sources.js').every((s) => s.url.startsWith('https://www.youtube.com/')), '영상 채널만 모은다');
});
test('유튜브가 잠시 거절하면 다시 묻고, 계속 안 되면 오류를 알린다', async () => {
  const { read } = require('../tools/update.js');
  const source = { name: '채널', region: 'kr', need: 'all', url: 'https://www.youtube.com/feeds/x' };
  const xml = '<feed><entry><yt:videoId>LQg9BIJgdZU</yt:videoId><title>AI</title><published>2026-12-24T18:00:01+00:00</published></entry></feed>';
  let n = 0;
  const flaky = async () => { n += 1; return n < 3 ? { ok: false, status: 503 } : { ok: true, text: async () => xml }; };
  assert.equal((await read(source, flaky, [0, 0])).length, 1);
  n = -9;
  await assert.rejects(read(source, flaky, [0, 0]), /503/);
});
test('응답이 없어 시간이 다 된 곳은 다시 묻지 않는다', async () => {
  const { read } = require('../tools/update.js');
  let n = 0;
  const slow = async () => { n += 1; throw Object.assign(new Error('시간 초과'), { name: 'TimeoutError' }); };
  await assert.rejects(read({ name: '채널', url: 'https://www.youtube.com/feeds/x' }, slow, [0, 0]), /시간 초과/);
  assert.equal(n, 1);
});
