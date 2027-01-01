const test = require('node:test');
const assert = require('node:assert/strict');
const { load, plain } = require('./load.js');
const AIN = load(['data/site.js', 'js/core.js', 'js/store.js']);
const { core, store } = AIN;
const same = (a, b) => assert.deepEqual(plain(a), b);
const memory = (init) => { const m = new Map(Object.entries(init || {})); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };

test('html은 끼워 넣은 글을 글자로만 보여 준다', () => {
  const bad = '<script>alert("1")</script>';
  assert.equal(String(core.html`<p>${bad}</p>`), '<p>&lt;script&gt;alert(&quot;1&quot;)&lt;/script&gt;</p>');
  assert.equal(String(core.html`<ul>${['a', '<b>'].map((x) => core.html`<li>${x}</li>`)}</ul>`), '<ul><li>a</li><li>&lt;b&gt;</li></ul>');
  assert.equal(String(core.html`${null}${undefined}${false}${0}`), '0');
});
test('검색은 대소문자를 가리지 않고 모든 낱말이 있어야 찾는다', () => {
  const items = [{ t: 'PubMed 검색', s: '문헌' }, { t: '개인정보', s: 'AI 안내' }];
  assert.equal(core.search(items, 'pubmed 문헌', ['t', 's']).length, 1);
  assert.equal(core.search(items, 'pubmed 개인정보', ['t', 's']).length, 0);
  assert.equal(core.search(items, '   ', ['t', 's']).length, 2);
});
test('빈 조건은 거르지 않는다', () => {
  const items = [{ a: 'x', b: '1' }, { a: 'y', b: '1' }];
  assert.equal(core.filter(items, { a: '', b: '1' }).length, 2);
  assert.equal(core.filter(items, { a: 'x', b: '1' }).length, 1);
});
test('최신순 정렬은 원본을 바꾸지 않고 날짜 없는 항목을 뒤로 보낸다', () => {
  const items = [{ date: '' }, { date: '2026-01' }, { date: '2026-12-21' }];
  same(core.newest(items).map((x) => x.date), ['2026-12-21', '2026-01', '']);
  assert.equal(items[0].date, '');
});
test('퀴즈 채점: 답하지 않은 문제는 오답이다', () => {
  const q = [['', [], 1, ''], ['', [], 0, '']];
  same(core.grade(q, [1, undefined]), { correct: 1, total: 2, results: [true, false] });
});
test('주소 해석: 이상한 주소도 오류를 내지 않는다', () => {
  same(core.route('#/week/3'), { name: 'week', arg: '3', query: {} });
  same(core.route(''), { name: 'home', arg: '', query: {} });
  same(core.route('#/search?q=%EA%B0%84%ED%98%B8'), { name: 'search', arg: '', query: { q: '간호' } });
  assert.equal(core.route('#/week/%E0%A4%A').name, 'week');
});
test('프롬프트와 표기문을 만든다', () => {
  const p = core.prompt({ role: '튜터', context: '복습', task: '문제 내기', rules: '', format: '표' });
  assert.match(p, /튜터/); assert.doesNotMatch(p, /지켜야/);
  const d = core.disclosure({ tool: 'ChatGPT', date: '2026-03-02', purpose: '개요 정리', part: '서론', check: '교재와 대조', edit: '문장을 다시 씀' });
  ['ChatGPT', '2026-03-02', '개요 정리', '서론', '교재와 대조', '문장을 다시 씀'].forEach((x) => assert.ok(d.includes(x), x));
  assert.match(core.disclosure({}), /\[도구 이름\]/);
});
test('개인정보로 보이는 글을 알아챈다', () => {
  same(core.privacy('환자 900101-1234567'), ['주민등록번호']);
  same(core.privacy('연락처 010-1234-5678, a@b.com'), ['전화번호', '이메일']);
  same(core.privacy('혈압 98/60mmHg, 2026-03-02'), []);
  assert.ok(core.privacy('환자명: 홍길동 등록번호 12345678').length === 2);
});
test('저장소: 저장하고 다시 읽는다', () => {
  const m = memory(); const s = store.create(m);
  s.toggle('saved', 'r-1'); s.setNote(3, '메모'); s.setQuiz(1, 3, 4); s.setQuiz(1, 2, 4);
  const again = store.create(m).get();
  same(again.saved, ['r-1']); assert.equal(again.notes[3], '메모');
  same(again.quiz[1], { best: 3, total: 4 });
  s.toggle('saved', 'r-1'); same(s.get().saved, []);
});
test('저장소가 막히거나 손상돼도 빈 상태로 동작한다', () => {
  same(store.create(memory({ 'aitube-nursing': '{broken' })).get().done, []);
  const odd = store.create(memory({ 'aitube-nursing': '{"done":"x","notes":[1],"quiz":{"1":"<b>"},"saved":[1,"ok"]}' })).get();
  same(odd.done, []); same(odd.notes, {}); same(odd.quiz, {}); same(odd.saved, ['ok']); same(odd.history, {});
  const blocked = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); }, removeItem() { throw new Error('blocked'); } };
  const s = store.create(blocked); s.toggle('done', '1');
  same(s.get().done, ['1']); assert.equal(s.persistent(), false);
  assert.doesNotThrow(() => store.create(null).toggle('done', '1'));
});
test('초기화하면 모두 지워진다', () => {
  const m = memory(); const s = store.create(m); s.toggle('done', '1'); s.reset();
  same(s.get().done, []); same(store.create(m).get().done, []);
});
test('학습 기록을 글로 내보낸다', () => {
  const s = store.create(memory()); s.toggle('done', '1'); s.setNote(1, '기억할 것');
  const t = JSON.stringify(core.report(s.get(), [{ n: 1, title: '첫 주' }], []));
  assert.match(t, /첫 주/); assert.match(t, /기억할 것/);
  const notes = JSON.stringify(core.noteReport(s.get(), [{ n: 1, title: '첫 주' }], []));
  assert.match(notes, /기억할 것/); assert.doesNotMatch(notes, /퀴즈/);
});

test('조회수와 올린 때를 유튜브처럼 짧게 쓴다', () => {
  same([878, 9999, 13309, 156915, 12012520, 230000000].map(core.compact), ['878', '9,999', '1.3만', '15만', '1201만', '2.3억']);
  const now = new Date('2026-12-25T12:00:00');
  same(['2026-12-25', '2026-12-22', '2026-12-04', '2026-09-14', '2023-07-28', '2027-01-01'].map((d) => core.ago(d, now)), ['오늘', '3일 전', '3주 전', '3개월 전', '3년 전', '오늘']);
});
test('메모 속 시간은 누를 수 있게, 나머지는 글자로만 보여 준다', () => {
  const out = String(core.stamps('[1:05] <b>핵심</b> [1:02:03]'));
  assert.match(out, /data-seek="65"/); assert.match(out, /data-seek="3723"/); assert.match(out, /&lt;b&gt;/);
});
test('영상을 길이로 나누고 원하는 순서로 정렬한다', () => {
  const v = [{ id: 'a', sec: 100, views: 5, date: '2025' }, { id: 'b', sec: 900, views: 9, date: '2024' }, { id: 'c', sec: 5000, views: 1, date: '2026' }];
  same(v.map((x) => core.length(x.sec)), ['short', 'mid', 'long']);
  same(core.order(v, 'views').map((x) => x.id), ['b', 'a', 'c']);
  same(core.order(v, 'short').map((x) => x.id), ['a', 'b', 'c']);
  same(core.order(v, '').map((x) => x.id), ['c', 'a', 'b']);
});
test('시청 기록: 최근에 본 순서와 본 위치를 기억한다', () => {
  const m = memory(); const s = store.create(m);
  s.watch('v-1', 0, 1000); s.watch('v-2', 30, 2000); s.watch('v-1', 12.7, 3000);
  same(store.create(m).recent(), ['v-1', 'v-2']);
  same(s.get().history['v-1'], { at: 3000, pos: 12 });
  s.forget(); same(s.recent(), []);
});
test('이전 판의 저장 기록을 새 형식으로 옮긴다', () => {
  const s = store.create(memory({ 'aitube-nursing': '{"saved":["v-1","r-1"],"watched":["v-2"]}' })).get();
  same(s.later, ['v-1']); same(s.saved, ['r-1']); same(Object.keys(s.history), ['v-2']);
});
test('다른 탭에서 적은 기록을 다시 읽어 덮어쓰지 않는다', () => {
  const box = {};
  const shared = { getItem: (k) => (k in box ? box[k] : null), setItem: (k, v) => { box[k] = v; } };
  const A = load(['js/core.js', 'js/store.js']);
  const one = A.store.create(shared);
  const two = A.store.create(shared);
  one.setNote(1, '첫 탭의 메모');
  two.sync();
  two.setNote(2, '둘째 탭의 메모');
  assert.deepEqual({ ...A.store.create(shared).get().notes }, { 1: '첫 탭의 메모', 2: '둘째 탭의 메모' });
});
test('길이를 모르는 영상은 짧은 영상으로 치지 않고 짧은 순에서 맨 뒤에 둔다', () => {
  assert.equal(core.length(0), '');
  assert.deepEqual(Array.from(core.order([{ id: 'x', sec: 0 }, { id: 'b', sec: 90 }, { id: 'a', sec: 30 }], 'short'), (v) => v.id), ['a', 'b', 'x']);
});
