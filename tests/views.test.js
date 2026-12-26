const test = require('node:test');
const assert = require('node:assert/strict');
const { load, scripts } = require('./load.js');
const files = scripts().filter((f) => f !== 'js/app.js');
const AIN = load(files, { location: { protocol: 'https:', hash: '', origin: 'https://example.test' } });
const evil = '<img src=x onerror=alert(1)>';
const fresh = () => { AIN.state = AIN.store.create(null); };
const draw = (hash) => { const r = AIN.core.route(hash); const v = AIN.views[r.name](r); return { title: v.title, body: String(v.body) }; };

test('모든 화면이 만들어지고 빠진 값이 보이지 않는다', () => {
  fresh();
  const D = AIN.data;
  const routes = ['home', 'weeks', 'news', 'latest', 'tools', 'topics', 'playlists', 'liked', 'later', 'history', 'notes', 'quiz', 'my', 'search', 'picks', 'lab', 'lab/errors', 'lab/check', 'lab/disclosure',
    ...D.weeks.flatMap((w) => [`week/${w.n}`, `quiz/${w.n}`]), ...D.videos.map((v) => `watch/${v.id}`)];
  routes.forEach((r) => {
    const { title, body } = draw(`#/${r}`);
    assert.ok(title, r);
    assert.equal((body.match(/<h1/g) || []).length, 1, `${r} 제목`);
    assert.doesNotMatch(body, /undefined|\[object Object\]|NaN/, r);
    assert.notEqual(title, '찾을 수 없는 화면', r);
  });
});
test('화면 속 내부 주소가 모두 실제 화면으로 이어진다', () => {
  fresh();
  ['home', 'news', 'tools', 'topics', 'playlists', 'weeks', 'quiz', 'my', 'lab', ...AIN.data.weeks.map((w) => `week/${w.n}`)].forEach((page) => {
    [...draw(`#/${page}`).body.matchAll(/href="(#\/[^"]*)"/g)].forEach(([, href]) => assert.notEqual(draw(href).title, '찾을 수 없는 화면', href));
  });
});
test('없는 주차, 영상, 실습은 안내 화면을 보여 준다', () => {
  ['week/99', 'week/abc', 'quiz/0', 'watch/none', 'lab/none', 'lab/constructor'].forEach((r) => assert.equal(draw(`#/${r}`).title, '찾을 수 없는 화면', r));
});
test('메모와 검색어의 태그는 글자로만 나온다', () => {
  fresh();
  AIN.state.setNote(1, `</textarea>${evil}`);
  [draw('#/week/1'), draw('#/notes'), draw(`#/search?q=${encodeURIComponent(evil)}`)].forEach((v) => {
    assert.doesNotMatch(v.body, /<img src=x/);
    assert.match(v.body, /&lt;img src=x/);
  });
});
test('실습 화면마다 환자 정보 안내가 있다', () => {
  ['lab', 'lab/errors', 'lab/check', 'lab/disclosure'].forEach((r) => assert.match(draw(`#/${r}`).body, /환자 정보는 AI에 입력하지 않습니다/, r));
});
test('검색 결과가 없으면 다음에 할 일을 알려 준다', () => assert.match(draw('#/search?q=zzzz없는말').body, /찾은 자료가 없습니다/));

test('시청 화면: 재생목록이 있으면 순서를 보여 주고, 맞지 않는 목록은 무시한다', () => {
  fresh();
  assert.match(draw('#/watch/v-pubmed-basic?list=pubmed').body, /2 \/ 4/);
  // 교수자가 영상을 등록하면 주차의 영상 수가 달라지므로 자료에서 센다.
  assert.match(draw('#/watch/v-llm-ko?list=week-3').body, new RegExp(`1 / ${AIN.ui.weekVideos(AIN.data.weeks[2]).length}<`));
  ['pubmed', 'none', 'week-99'].forEach((x) => assert.doesNotMatch(draw(`#/watch/v-llm-ko?list=${x}`).body, /class="queue"/, x));
});
test('이어 보기: 멈춘 곳부터 재생하고, 끝까지 본 영상은 처음부터 재생한다', () => {
  fresh();
  AIN.state.watch('v-llm-ko', 120, 1); AIN.state.watch('v-llm-ibm', 330, 2);
  assert.match(draw('#/watch/v-llm-ko').body, /start=120&/);
  assert.match(draw('#/watch/v-llm-ibm').body, /start=0&/);
  assert.match(draw('#/').body, /이어서 보기/);
  assert.match(draw('#/history').body, /LLM 설명/);
});
test('로드맵: 제목과 숫자는 고정 칸에, 주차 카드 15개는 그 아래에 있다', () => {
  fresh();
  const [top, rest] = draw('#/weeks').body.split(/<\/div><section/, 2);
  assert.match(top, /^<div class="pinned"><header[\s\S]*<h1[\s\S]*열어 본 영상[\s\S]*마친 주차/);
  assert.doesNotMatch(top, /week-card/);
  assert.equal((draw('#/weeks').body.match(/<li class="week-card"><div class="week-head">/g) || []).length, 15);
  assert.ok(rest);
});
test('내 학습의 영상 수는 지금 있는 영상만 세어 로드맵과 같다', () => {
  fresh();
  AIN.state.watch('v-llm-ko', 10, 1); AIN.state.watch('v-gone', 10, 2);
  assert.match(draw('#/my').body, /<strong>1편<\/strong>을 열어/);
  assert.match(draw('#/weeks').body, new RegExp(`<strong>1/${AIN.data.videos.length}</strong>`));
});
test('영상 노트의 태그는 글자로만 나온다', () => {
  fresh();
  AIN.state.setVideoNote('v-llm-ko', `</textarea>${evil}`);
  ['#/watch/v-llm-ko', '#/notes'].forEach((r) => assert.doesNotMatch(draw(r).body, /<img src=x/));
});
test('파일로 열면 YouTube로 가는 단추를 보여 준다', () => {
  const local = load(files, { location: { protocol: 'file:', hash: '' } });
  local.state = local.store.create(null);
  const body = String(local.views.watch(local.core.route('#/watch/v-llm-ko')).body);
  assert.match(body, /YouTube에서 재생/); assert.doesNotMatch(body, /<iframe/);
});
test('로고는 AITube만 보여 준다', () => {
  const page = require('node:fs').readFileSync(require('node:path').join(__dirname, '../index.html'), 'utf8');
  assert.match(page, /<a class="brand"[^>]*><span>AI<\/span><b>Tube<\/b><\/a>/);
});
test('AI의 미래 영상에는 예측이라는 안내가 있고 경고와 반론이 함께 있다', () => {
  fresh();
  assert.match(draw('#/watch/v-f-yudkowsky').body, /확정된 사실이 아닙니다/);
  assert.doesNotMatch(draw('#/watch/v-llm-ko').body, /확정된 사실이 아닙니다/);
  const debate = AIN.data.playlists.find((p) => p.id === 'debate').videos;
  ['v-f-yudkowsky', 'v-f-lecun', 'v-f-normal', 'v-f-check'].forEach((id) => assert.ok(debate.includes(id), id));
});
test('홈의 미래 영상 묶음은 이름이 "AI와 인류의 미래"이고 AGI 영상이 나온다', () => {
  fresh();
  const { body } = draw('#/home');
  assert.match(body, /<h2>AI와 인류의 미래/);
  assert.doesNotMatch(body, /AI 2027, 2030과/);
  assert.match(body, /watch\/v-f-agi-kbs/);
});
