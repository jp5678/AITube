// 1학년 수업 범위와 바뀐 이름을 지키는지 확인한다.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load, plain } = require('./load.js');
const D = plain(load(['site', 'weeks', 'videos', 'video-extra', 'playlists', 'resources', 'quiz', 'glossary'].map((f) => `data/${f}.js`)).data);
const OLD_NAME = /노트북\s?LM|NotebookLM/;

test('7·9·10·11주는 1학년 주제로 바뀌었고 전문 용어가 남아 있지 않다', () => {
  const HARD = /PICO|MeSH|PubMed|SBAR|패혈증|민감도|특이도|음성인식|체계적 문헌고찰/;
  assert.equal(D.weeks[10].title, 'AI와 인류의 미래');
  [7, 9, 10, 11].forEach((n) => {
    const { videos, resources, ...text } = D.weeks[n - 1];
    assert.doesNotMatch(JSON.stringify([text, D.quiz[n], D.glossary.filter((g) => g.week === n)]), HARD, `${n}주`);
    videos.forEach((id) => assert.equal(D.videos.find((v) => v.id === id).level, '입문', id));
  });
});
test('옛 이름 노트북LM은 새 이름 Gemini Notebook과 함께만 쓴다', () => {
  [...D.videos, ...D.resources, ...D.weeks].filter((x) => OLD_NAME.test(JSON.stringify(x)))
    .forEach((x) => assert.match(JSON.stringify(x), /Gemini Notebook/, x.id || x.title));
  D.videos.forEach((v) => assert.ok(!OLD_NAME.test(v.title) || /Gemini Notebook/.test(v.title), v.id));
  assert.equal(D.resources.find((r) => r.id === 'r-tool-notebook').url, 'https://notebook.google.com/');
});
test('AGI와 초지능 재생목록에 개념 영상과 반론이 함께 있다', () => {
  const agi = D.playlists.find((p) => p.id === 'agi');
  assert.ok(agi && agi.videos.length >= 8);
  ['v-f-agi-kbs', 'v-f-agi-ibm', 'v-f-ng'].forEach((id) => assert.ok(agi.videos.includes(id), id));
});
