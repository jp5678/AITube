// 내 컴퓨터에서 사이트를 연다. 화면의 "최신 영상 업데이트" 단추가 새 영상을 바로 모을 수 있다. 실행: node tools/serve.js
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { run } = require('./update.js');
const root = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
const PUBLIC = /^\/(index\.html|icon\.svg|(css|js|data)\/[\w-]+\.(js|css))$/;
const LOCAL = /^(localhost|127\.0\.0\.1)(:\d+)?$/;

function createServer(collect = run) {
  let working = null; // 여러 번 눌러도 한 번만 모은다
  const send = (res, code, type, body) => { res.writeHead(code, { 'content-type': `${type}; charset=utf-8`, 'cache-control': 'no-store' }); res.end(body); };
  async function update(req, res) {
    // 다른 웹사이트가 몰래 부르지 못하도록 전용 머리글을 요구한다.
    if (req.headers['x-aitube'] !== '1') { send(res, 403, 'text/plain', '허용되지 않은 요청입니다.'); return; }
    working = working || Promise.resolve().then(collect).finally(() => { working = null; });
    try { send(res, 200, 'application/json', JSON.stringify(await working)); } catch (e) {
      console.error('모으기 실패', e);
      send(res, 502, 'text/plain', '자료를 가져오지 못했습니다.');
    }
  }
  return http.createServer((req, res) => {
    if (!LOCAL.test(req.headers.host || '')) { send(res, 403, 'text/plain', '허용되지 않은 주소입니다.'); return; }
    const name = req.url.split('?')[0].replace(/^\/$/, '/index.html');
    if (req.method === 'POST' && name === '/update') { update(req, res); return; }
    if (req.method !== 'GET' || !PUBLIC.test(name)) { send(res, 404, 'text/plain', '없는 파일입니다.'); return; }
    fs.readFile(path.join(root, name), (e, body) => (e ? send(res, 404, 'text/plain', '없는 파일입니다.') : send(res, 200, TYPES[path.extname(name)], body)));
  });
}
module.exports = { createServer };
if (require.main === module) {
  const port = Number(process.argv[2]) || 4173;
  createServer().on('error', (e) => { console.error(e.code === 'EADDRINUSE' ? `이미 열려 있습니다: http://localhost:${port}` : e.message); process.exitCode = 1; })
    .listen(port, '127.0.0.1', () => console.log(`사이트를 열었습니다: http://localhost:${port}\n끝내려면 이 창을 닫으세요.`));
}
