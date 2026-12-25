// 새 소식, 논문, 영상을 모아 data/latest.js에 저장한다. 실행: node tools/update.js
const fs = require('node:fs');
const path = require('node:path');
const { load, root, plain } = require('../tests/load.js');
const { parseRss, parseYoutube, pick, serialize, seoul } = require('./feeds.js');
const SOURCES = require('./sources.js');
const FILE = 'data/latest.js';
const TIMEOUT = 20000;
const AGENT = 'Mozilla/5.0 (compatible; AITube-updater/1.0)';
const get = (url) => fetch(url, { headers: { 'user-agent': AGENT }, signal: AbortSignal.timeout(TIMEOUT) });

async function read(source) {
  const res = await get(source.url);
  if (!res.ok) throw new Error(`응답 ${res.status}`);
  const parse = source.type === 'youtube' ? parseYoutube : parseRss;
  return pick(parse(await res.text(), source), source.need);
}
async function run() {
  const files = ['data/site.js', 'js/latest.js', ...(fs.existsSync(path.join(root, FILE)) ? [FILE] : [])];
  const AIN = load(files);
  const old = plain((AIN.data.latest || { items: [] }).items);
  const jobs = [{ name: 'PubMed', run: () => AIN.latest.fetchPapers(get) }, ...SOURCES.map((s) => ({ name: s.name, run: () => read(s) }))];
  const results = await Promise.allSettled(jobs.map((j) => j.run()));
  results.forEach((r, i) => console.log(r.status === 'fulfilled' ? `가져옴  ${jobs[i].name} ${r.value.length}개` : `실패    ${jobs[i].name}: ${r.reason.message}`));
  const good = results.filter((r) => r.status === 'fulfilled');
  if (!good.length) throw new Error('한 곳도 연결하지 못해 이전 자료를 그대로 둡니다. 인터넷 연결을 확인하세요.');
  const now = Date.now();
  const items = plain(AIN.latest.merge(old, good.flatMap((r) => r.value), seoul(now)));
  const time = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul', dateStyle: 'short', timeStyle: 'short' }).format(now);
  fs.writeFileSync(path.join(root, FILE), serialize({ at: time, items }));
  const known = new Set(old.map((x) => x.id));
  const added = items.filter((x) => !known.has(x.id)).length;
  console.log(`\n새 자료 ${added}개를 더해 모두 ${items.length}개를 저장했습니다. (${time})`);
  return { added, total: items.length, at: time };
}
module.exports = { run };
if (require.main === module) run().catch((e) => { console.error(e.message); process.exitCode = 1; });
