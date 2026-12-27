const test = require('node:test');
const assert = require('node:assert/strict');
const { load, plain } = require('./load.js');
const D = plain(load(['site', 'weeks', 'videos', 'video-extra', 'playlists', 'resources', 'quiz', 'labs', 'glossary'].map((f) => `data/${f}.js`)).data);
const ids = (list) => new Set(list.map((x) => x.id));
const DATE = /^\d{4}(-\d{2}(-\d{2})?)?$/;

test('15주가 순서대로 있고 필수 내용이 채워져 있다', () => {
  assert.deepEqual(D.weeks.map((w) => w.n), Array.from({ length: 15 }, (_, i) => i + 1));
  D.weeks.forEach((w) => {
    ['title', 'goal', 'activity', 'discuss'].forEach((k) => assert.ok(w[k], `${w.n}주 ${k}`));
    assert.ok(w.points.length >= 5 && w.videos.length >= 5 && new Set(w.videos).size === w.videos.length && w.resources.length >= 2, `${w.n}주 자료`);
  });
});
test('ID가 겹치지 않고 주차가 가리키는 자료가 모두 있다', () => {
  assert.equal(ids(D.videos).size, D.videos.length);
  assert.equal(ids(D.resources).size, D.resources.length);
  D.weeks.forEach((w) => {
    w.videos.forEach((id) => assert.ok(ids(D.videos).has(id), `${w.n}주 ${id}`));
    w.resources.forEach((id) => assert.ok(ids(D.resources).has(id), `${w.n}주 ${id}`));
  });
});
test('모든 읽을 자료에 출처, 날짜, 확인일, 확인 범위가 있다', () => {
  assert.ok(D.resources.length >= 55);
  D.resources.forEach((r) => {
    ['title', 'org', 'summary', 'why', 'basis', 'checked'].forEach((k) => assert.ok(r[k], `${r.id} ${k}`));
    assert.match(r.url, /^https:\/\//, r.id);
    assert.ok(D.site.topics[r.topic] && D.site.types[r.type], r.id);
    assert.ok(['kr', 'int'].includes(r.region), r.id);
    if (r.type !== 'tool') assert.match(r.date, DATE, r.id);
    if (DATE.test(r.date)) assert.ok(r.date <= r.checked, `${r.id} 미래 날짜`);
  });
  assert.equal(new Set(D.resources.map((r) => r.url)).size, D.resources.length, '주소 중복');
});
test('영상 정보가 올바르다', () => {
  D.videos.forEach((v) => {
    assert.match(v.yt, /^[\w-]{11}$/, v.id);
    assert.ok(v.sec > 0 && v.title && v.channel && v.summary, v.id);
    assert.ok(D.site.topics[v.topic] && ['입문', '중급', '심화'].includes(v.level) && ['ko', 'en'].includes(v.lang), v.id);
  });
  assert.equal(new Set(D.videos.map((v) => v.yt)).size, D.videos.length);
});
test('모든 주제에 영상이 5편 이상 있다', () => {
  Object.keys(D.site.topics).forEach((k) => assert.ok(D.videos.filter((v) => v.topic === k).length >= 5, k));
  assert.equal(D.site.topics.hacking, '해킹');
});
test('퀴즈는 주차마다 10문제이고 정답 번호가 보기 안에 고르게 있다', () => {
  D.weeks.forEach((w) => {
    assert.equal(D.quiz[w.n].length, 10, `${w.n}주`);
    [0, 1, 2, 3].forEach((k) => assert.ok(D.quiz[w.n].filter((q) => q[2] === k).length <= 4, `${w.n}주 정답이 ${k}번에 몰림`));
    D.quiz[w.n].forEach(([q, options, answer, why]) => {
      assert.ok(q && why && options.length === 4 && new Set(options).size === 4, q);
      assert.ok(Number.isInteger(answer) && answer >= 0 && answer < 4, q);
    });
  });
});
test('퀴즈 문제는 서로 겹치지 않는다', () => {
  const all = Object.values(D.quiz).flat().map(([q]) => q);
  assert.equal(new Set(all).size, 150);
});
test('실습 사례에는 맞는 문장과 틀린 문장이 모두 있고 해설이 있다', () => {
  D.labs.errors.forEach((e) => {
    assert.ok(e.lines.some((l) => l[1]) && e.lines.some((l) => !l[1]), e.id);
    e.lines.forEach((l) => assert.ok(l[0] && l[2], e.id));
  });
  D.labs.prompts.forEach((p) => ['role', 'context', 'task', 'rules', 'format'].forEach((k) => assert.ok(p[k], p.id)));
});
test('용어에 뜻과 올바른 주차가 있다', () => {
  D.glossary.forEach((g) => assert.ok(g.ko && g.en && g.def && g.week >= 1 && g.week <= 15, g.ko));
  assert.equal(new Set(D.glossary.map((g) => g.ko)).size, D.glossary.length);
});

test('영상마다 조회수, 자막 정보, 토론 질문이 있고 재생목록의 영상이 모두 있다', () => {
  D.videos.forEach((v) => assert.ok(v.views > 0 && v.ask && (v.lang === 'ko' ? !v.sub : ['ko', 'in', 'auto'].includes(v.sub)), v.id));
  D.videos.filter((v) => v.sub === 'auto').forEach((v) => assert.ok(v.base, v.id));
  D.playlists.forEach((p) => { assert.ok(p.name && p.desc && p.videos.length >= 3, p.id); p.videos.forEach((id) => assert.ok(ids(D.videos).has(id), id)); });
});
test('2주에는 정보를 가려 읽는 주제가 10개 이상 있고 새 영상과 용어가 이어진다', () => {
  const w = D.weeks[1];
  assert.ok(w.points.length >= 10 && w.videos.length >= 10 && w.resources.includes('r-kdca-portal'));
  [/옆으로 읽/, /필터 버블/, /인과/, /63\.6%/, /날짜/].forEach((re) => assert.ok(w.points.some((p) => re.test(p)), String(re)));
  ['필터 버블', '옆으로 읽기', '상관관계와 인과관계'].forEach((ko) => assert.equal(D.glossary.find((g) => g.ko === ko)?.week, 2, ko));
});
