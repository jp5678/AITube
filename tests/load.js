// 브라우저용 스크립트를 Node에서 그대로 불러온다.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');

function scripts() {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  // 교수자가 어떤 영상을 빼도 테스트가 깨져 배포가 멈추지 않도록, 뺀 영상과 자동으로 모은 영상 목록은 따로 확인한다(tests/dropped.test.js, tests/weekly.test.js).
  return [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]).filter((f) => !['data/dropped.js', 'data/weekly.js'].includes(f));
}
function load(files, extra) {
  const window = Object.assign({ URLSearchParams, TextEncoder, console, addEventListener() {} }, extra);
  window.window = window;
  const context = vm.createContext(window);
  files.forEach((f) => vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), context, { filename: path.join(root, f) }));
  return window.AIN;
}
// vm 안에서 만든 객체를 비교할 수 있도록 일반 객체로 바꾼다.
const plain = (v) => JSON.parse(JSON.stringify(v));
module.exports = { load, scripts, plain, root };
