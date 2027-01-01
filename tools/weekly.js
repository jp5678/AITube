// 매주 일요일 저녁, 모아 둔 새 영상 가운데 주차가 분명한 것을 골라 15주 로드맵에 넣는다. (.github/workflows/update.yml이 tools/update.js 다음에 실행)
//   node tools/weekly.js        지난번에서 8일이 지났을 때만 바꾼다(일요일 예약이 빠졌을 때의 대비)
//   node tools/weekly.js now    바로 바꾼다
const fs = require('node:fs');
const path = require('node:path');
const { load, root, plain } = require('../tests/load.js');
const { seoul } = require('./feeds.js');
const FILE = 'data/weekly.js';
const TIMEOUT = 15000;
const DAY = 86400000;
const ADD = 2; // 한 번에 주차마다 더할 영상 수
const KEEP = 3; // 주차마다 남길 새 영상 수. 넘으면 오래된 것부터 빠진다
const FRESH_DAYS = 30;
const LATE_DAYS = 8;
const SEC = { min: 60, max: 7200 };
const SKIP = /#?shorts\b|쇼츠|실시간|라이브|\blive\b|🔴|핫이슈/i;
const CARE = /간호|임상|병원|병동|환자|의료|의사|수술|진료|돌봄/; // 15주(간호 현장)에는 로봇 소식만으로 넣지 않는다

const serialize = (data) => `// 매주 일요일에 자동으로 모은 로드맵의 새 영상. tools/weekly.js가 만들므로 직접 고치지 마세요.\nwindow.AIN = window.AIN || {};\nAIN.data = AIN.data || {};\nAIN.data.weekly = ${JSON.stringify(data, null, 1).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, ' ')};\n`;
const due = (at, now, forced) => forced || !at || now - Date.parse(`${at.replace(' ', 'T')}:00+09:00`) >= LATE_DAYS * DAY;

// 주차가 분명한 한국어 새 영상을 최신순으로 고른다. 이미 있거나 교수자가 뺀 영상은 넣지 않는다.
function candidates({ items, weekly, past = [], added, dropped, hidden, videos }, R, now) {
  const known = new Set([...weekly, ...past, ...added, ...dropped, ...videos].map((x) => x.yt));
  const cut = new Set(hidden.map((x) => x.id));
  const fits = (x) => { const c = R.classify(x.title); return c.sure && c.lang === 'ko' && (c.week !== 15 || CARE.test(x.title)); };
  return items.filter((x) => x.kind === 'video' && !known.has(x.yt) && !cut.has(x.id) && !SKIP.test(x.title) && now - Date.parse(x.date) <= FRESH_DAYS * DAY && fits(x))
    .map((x) => ({ ...x, week: R.classify(x.title).week })).sort((a, b) => b.date.localeCompare(a.date));
}
const limit = (list, max) => list.filter((x, i) => list.slice(0, i).filter((y) => y.week === x.week).length < max);
const choose = (data, R, now) => limit(candidates(data, R, now), ADD);

function entry(x, R, today, sec) {
  const { topic, week, level, lang } = R.classify(x.title);
  return { yt: x.yt, title: x.title.slice(0, R.LIMIT.title), channel: x.org, sec: sec || 0, date: x.date, topic, week, level, lang, added: today };
}
const merge = (old, add) => limit([...add, ...old].sort((a, b) => b.date.localeCompare(a.date)), KEEP);
// 교수자가 빼거나 등록한 영상을 덜고 새 영상을 더한다. 목록에서 나간 영상은 학생의 노트에 제목을 보여 줄 수 있게 past에 적어 둔다.
function renew({ items: old, past = [] }, add, { added, dropped, hidden }) {
  const gone = new Set([...added.map((x) => x.yt), ...dropped.map((x) => x.yt), ...hidden.map((x) => x.id.replace(/^y-/, ''))]);
  const items = merge(old.filter((x) => !gone.has(x.yt)), add);
  const here = new Set(items.map((x) => x.yt));
  const left = old.filter((x) => !here.has(x.yt)).map(({ yt, title, channel }) => ({ yt, title, channel }));
  return { items, past: [...left, ...past] };
}

// 쇼츠인지와 길이를 유튜브에 묻는다. 연결이 안 되면 모르는 대로 둔다.
async function look(yt) {
  const get = (url, more) => fetch(url, { signal: AbortSignal.timeout(TIMEOUT), ...more });
  const [short, sec] = await Promise.allSettled([
    get(`https://www.youtube.com/shorts/${yt}`, { method: 'HEAD', redirect: 'manual' }).then((r) => r.status === 200),
    get(`https://www.youtube.com/watch?v=${yt}`).then((r) => r.text()).then((t) => Number((/"lengthSeconds":"(\d+)"/.exec(t) || [])[1]) || 0)
  ]);
  [short, sec].filter((r) => r.status === 'rejected').forEach((r) => console.warn(`유튜브 확인을 건너뜀 (${yt}): ${r.reason.message}`));
  return { short: short.value === true, sec: sec.value || 0 };
}
async function check(list, ask) {
  const facts = await Promise.all(list.map((x) => ask(x.yt)));
  return list.map((x, i) => ({ ...x, sec: facts[i].sec || 0, short: facts[i].short })).filter((x) => !x.short && (!x.sec || (x.sec >= SEC.min && x.sec <= SEC.max)));
}

async function run(forced) {
  const names = ['site', 'weeks', 'videos', 'added', 'dropped', 'hidden', 'latest', ...(fs.existsSync(path.join(root, FILE)) ? ['weekly'] : [])];
  const data = plain(load(names.map((n) => `data/${n}.js`)).data);
  const R = load(['data/site.js', 'js/register.js']).register;
  const before = data.weekly || { at: '', items: [] };
  const now = Date.now();
  if (!due(before.at, now, forced)) return console.log(`로드맵 새 영상은 ${before.at}에 바꿨으므로 그대로 둡니다.`);
  // 걸러지는 영상이 있어도 주차마다 채울 수 있게, 모두 확인한 뒤 고른다.
  const pool = candidates({ ...data, items: data.latest.items, weekly: before.items, past: before.past }, R, now);
  const add = limit(await check(pool, look), ADD).map((x) => plain(entry(x, R, seoul(now), x.sec)));
  const { items, past } = renew(before, add, data);
  const at = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul', dateStyle: 'short', timeStyle: 'short' }).format(now);
  fs.writeFileSync(path.join(root, FILE), serialize({ at, items, past }));
  add.forEach((x) => console.log(`${x.week}주 ${x.date} ${x.channel}: ${x.title}`));
  return console.log(`로드맵에 새 영상 ${add.length}편을 더해 모두 ${items.length}편입니다. (${at})`);
}
module.exports = { serialize, due, choose, entry, merge, renew, check };
if (require.main === module) run(process.argv[2] === 'now').catch((e) => { console.error(e.message); process.exitCode = 1; });
