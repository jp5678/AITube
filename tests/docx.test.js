// 문서 파일(.docx)이 올바른 ZIP이고 안의 글이 그대로인지 확인한다.
const test = require('node:test');
const assert = require('node:assert/strict');
const zlib = require('node:zlib');
const { load } = require('./load.js');
const AIN = load(['js/core.js', 'js/docx.js']);

test('문서 파일: ZIP의 크기, 위치, 검사값이 맞다', () => {
  const file = Buffer.concat(AIN.docx.build([{ style: 'Title', text: '나의 학습 기록' }]).map((x) => Buffer.from(x)));
  const end = file.length - 22;
  assert.equal(file.readUInt32LE(end), 0x06054b50);
  const names = [];
  let at = file.readUInt32LE(end + 16);
  assert.equal(at + file.readUInt32LE(end + 12), end);
  for (let i = 0; i < file.readUInt16LE(end + 10); i += 1) {
    assert.equal(file.readUInt32LE(at), 0x02014b50);
    const [crc, size, nameSize, start] = [file.readUInt32LE(at + 16), file.readUInt32LE(at + 24), file.readUInt16LE(at + 28), file.readUInt32LE(at + 42)];
    names.push(file.toString('utf8', at + 46, at + 46 + nameSize));
    assert.equal(file.readUInt32LE(start), 0x04034b50);
    assert.equal(zlib.crc32(file.subarray(start + 30 + nameSize, start + 30 + nameSize + size)), crc);
    at += 46 + nameSize;
  }
  assert.deepEqual(names, ['[Content_Types].xml', '_rels/.rels', 'word/_rels/document.xml.rels', 'word/document.xml', 'word/styles.xml']);
});
test('문서 파일: 특수 문자와 줄바꿈을 안전하게 넣는다', () => {
  const xml = AIN.docx.parts([{ text: '<b> & "값"\u0001\n둘째 줄 😀\ud800' }, { widths: [1, 1], rows: [['주차', '점수'], ['1주', '9/10']] }])['word/document.xml'];
  assert.match(xml, /&lt;b&gt; &amp; &quot;값&quot;<\/w:t><w:br\/><w:t xml:space="preserve">둘째 줄 😀<\/w:t>/);
  assert.equal((xml.match(/<w:tr>/g) || []).length, 2);
});
test('학습 기록지: 세로 축이 0부터 100까지 같은 간격이다', () => {
  const A = load(['data/site.js', 'data/weeks.js', 'js/core.js', 'js/chart.js']);
  const out = String(A.chart({ done: [], quiz: { 1: { best: 10, total: 10 }, 2: { best: 0, total: 10 } } }));
  const lines = [...out.matchAll(/x1="0" x2="900" y1="([\d.]+)"/g)].map((m) => Math.round(Number(m[1])));
  assert.deepEqual(lines, [0, 30, 60, 90, 120, 150]);
  assert.match(out, /<span>100%<\/span><span>80%<\/span><span>60%<\/span><span>40%<\/span><span>20%<\/span><span>0%<\/span>/);
  assert.deepEqual([...out.matchAll(/data-y="([\d.]+)"/g)].map((m) => Number(m[1])), [0, 100]);
});
