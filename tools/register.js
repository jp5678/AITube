// GitHub에 올라온 영상 등록 요청을 data/added.js에, 영상 빼기 요청을 data/dropped.js에, 동향 빼기 요청을 data/hidden.js에 반영한다. (.github/workflows/update.yml이 실행)
//   node tools/register.js        요청을 읽어 반영하고 결과를 적어 둔다
//   node tools/register.js close  사이트에 올린 뒤 요청에 답을 달고 닫는다
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { load, root, plain } = require('../tests/load.js');
const RESULT = path.join(process.env.RUNNER_TEMP || os.tmpdir(), 'aitube-register.json');
const TIMEOUT = 20000;
const NOTE = { added: '"추천 영상" 화면에서 더한 영상', hidden: '"최신 동향"에서 뺀 소식', dropped: '사이트에서 뺀 영상' };
const ENOUGH = 5; // 주차마다 두려는 필수 영상 수
const HEAD = (name) => `// 교수자가 ${NOTE[name]}. tools/register.js가 자동으로 고치므로 직접 고치지 않아도 됩니다.\nwindow.AIN = window.AIN || {};\nAIN.data = AIN.data || {};\n`;
const serialize = (list, name = 'added') => `${HEAD(name)}AIN.data.${name} = ${JSON.stringify(list, null, 2).replace(/\u2028|\u2029/g, ' ')};\n`;
const read = () => load(['data/site.js', 'data/weeks.js', 'data/videos.js', 'data/added.js', 'data/dropped.js', 'data/hidden.js', 'js/register.js']);

function env() {
  const { GITHUB_REPOSITORY: repo, GITHUB_REPOSITORY_OWNER: owner, GITHUB_TOKEN: token } = process.env;
  if (!repo || !owner || !token) throw new Error('GitHub Actions에서만 실행할 수 있습니다. (저장소 정보와 토큰이 없음)');
  return { repo, owner, token };
}
async function api(url, method, body) {
  const { repo, token } = env();
  const res = await fetch(`https://api.github.com/repos/${repo}/${url}`, { method: method || 'GET', body: body && JSON.stringify(body), signal: AbortSignal.timeout(TIMEOUT),
    headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'user-agent': 'AITube' } });
  if (!res.ok) throw new Error(`GitHub 응답 ${res.status}: ${method || 'GET'} ${url}`);
  return res.json();
}
// 저장소 주인이 올린 등록 요청만 오래된 것부터 고른다.
const wanted = (issues, owner, titles) => issues.filter((x) => !x.pull_request && x.user && x.user.login === owner && titles.some((t) => String(x.title).startsWith(t)))
  .sort((a, b) => a.number - b.number);

// 영상이 실제로 있는지 유튜브에 묻는다. 잠시 연결되지 않거나 막히면 화면에서 확인한 값을 그대로 쓴다.
async function lookup(yt) {
  try {
    const res = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${yt}`)}`, { signal: AbortSignal.timeout(TIMEOUT) });
    if ([400, 401, 404].includes(res.status)) return { missing: true };
    return res.ok ? { channel: (await res.json()).author_name } : {};
  } catch (e) { console.warn(`유튜브 확인을 건너뜀 (${yt}): ${e.message}`); return {}; }
}
// 요청 하나를 반영한 새 목록과 답을 돌려준다.
async function handle(list, issue, AIN, look, today) {
  const { register: R, data } = AIN;
  const req = R.readIssue(issue.title, issue.body);
  const no = (text) => ({ list, ok: false, text });
  if (!req || !req.item) return no('요청 내용을 읽지 못했습니다. 사이트의 "추천 영상" 화면에서 다시 만들어 주세요.');
  if (req.action === 'remove') {
    const next = list.filter((x) => x.yt !== req.item.yt);
    return next.length < list.length ? { list: next, ok: true, text: '사이트에서 영상을 뺐습니다.' } : no('등록한 영상 가운데 찾지 못했습니다. 이미 뺐을 수 있습니다.');
  }
  const { item, errors } = R.clean(req.item, data);
  if (errors.length) return no(errors.join(' '));
  if (list.some((x) => x.yt === item.yt) || data.videos.some((v) => !v.pick && v.yt === item.yt)) return no('이미 사이트에 있는 영상입니다.');
  if (data.dropped.some((x) => x.yt === item.yt)) return no('사이트에서 뺀 영상입니다. "추천 영상" 화면의 "뺀 영상 되돌리기"를 이용해 주세요.');
  const real = await look(item.yt);
  if (real.missing) return no('유튜브에서 영상을 찾을 수 없습니다. 비공개이거나 삭제된 영상일 수 있습니다.');
  const saved = R.clean({ ...item, channel: real.channel || item.channel }, data).item;
  const place = `${R.weekOf(saved)}주차와 "${data.site.topics[saved.topic]}" 주제`;
  return { list: [{ ...saved, added: today }, ...list], ok: true, text: `등록했습니다. ${place}에서 볼 수 있습니다.` };
}
// 처음부터 골라 둔 영상을 빼거나 되돌리는 요청 하나를 반영한다. 영상이 모자라게 된 주차가 있으면 답에 적는다.
function handleDrop(dropped, issue, { register: R, data }, today) {
  const req = R.readIssue(issue.title, issue.body);
  const no = (text) => ({ list: dropped, ok: false, text });
  if (!req || !req.item) return no('요청 내용을 읽지 못했습니다. 사이트에서 다시 만들어 주세요.');
  const { yt } = req.item;
  const was = dropped.some((x) => x.yt === yt);
  if (req.action === 'restore') return was ? { list: dropped.filter((x) => x.yt !== yt), ok: true, text: '영상을 원래 자리로 되돌렸습니다.' } : no('뺀 영상 가운데 찾지 못했습니다. 이미 되돌렸을 수 있습니다.');
  const v = data.videos.find((x) => !x.pick && x.yt === yt);
  if (was || !v) return no('사이트에서 찾지 못한 영상입니다. 이미 뺐을 수 있습니다.');
  const list = [{ id: v.id, yt: v.yt, title: v.title, channel: v.channel, added: today }, ...dropped];
  const gone = new Set(list.map((x) => x.id));
  const short = data.weeks.filter((w) => w.videos.includes(v.id)).map((w) => ({ n: w.n, left: w.videos.filter((id) => !gone.has(id)).length })).filter((w) => w.left < ENOUGH);
  const note = short.length ? ` ${short.map((w) => `${w.n}주차 영상이 ${w.left}편`).join(', ')} 남았습니다. "추천 영상"에서 그 주차를 골라 다른 영상을 등록할 수 있습니다.` : '';
  return { list, ok: true, text: `사이트에서 영상을 뺐습니다.${note}` };
}
// 최신 동향의 소식을 빼거나 되돌리는 요청 하나를 반영한다.
function handleFeed(hidden, issue, R, today) {
  const req = R.readIssue(issue.title, issue.body);
  const no = (text) => ({ list: hidden, ok: false, text });
  if (!req) return no('요청 내용을 읽지 못했습니다. 사이트의 "최신 동향" 화면에서 다시 만들어 주세요.');
  const { item, errors } = R.cleanFeed(req.item);
  if (errors.length) return no(errors.join(' '));
  const rest = hidden.filter((x) => x.id !== item.id);
  const was = rest.length < hidden.length;
  if (req.action === 'show') return was ? { list: rest, ok: true, text: '최신 동향에 다시 보이게 했습니다. 오래된 소식은 목록에 없을 수 있습니다.' } : no('뺀 소식 가운데 찾지 못했습니다. 이미 되돌렸을 수 있습니다.');
  return was ? no('이미 뺀 소식입니다.') : { list: [{ ...item, added: today }, ...hidden], ok: true, text: '최신 동향에서 뺐습니다. 다음에 자료를 모을 때도 나오지 않습니다.' };
}
// 요청이 어느 목록을 고치는지 고른다. 빼기 요청은 직접 등록한 영상이면 added, 아니면 dropped를 고친다.
function target(issue, added, R) {
  const req = R.readIssue(issue.title, issue.body);
  const is = (...names) => names.some((k) => String(issue.title).startsWith(R.TITLE[k]));
  if (is('hide', 'show')) return 'hidden';
  if (is('restore')) return 'dropped';
  return is('remove') && !(req && req.item && added.some((x) => x.yt === req.item.yt)) ? 'dropped' : 'added';
}
async function run() {
  const { owner } = env();
  const AIN = read();
  const issues = wanted(await api(`issues?state=open&creator=${encodeURIComponent(owner)}&per_page=100`), owner, Object.values(AIN.register.TITLE));
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul', dateStyle: 'short' }).format(Date.now());
  const lists = { added: plain(AIN.data.added), dropped: plain(AIN.data.dropped), hidden: plain(AIN.data.hidden) };
  const work = {
    added: (issue) => handle(lists.added, issue, AIN, lookup, today),
    dropped: (issue) => handleDrop(lists.dropped, issue, AIN, today),
    hidden: (issue) => handleFeed(lists.hidden, issue, AIN.register, today)
  };
  const changed = new Set();
  const results = [];
  for (const issue of issues) { // 앞 요청의 결과가 다음 요청에 영향을 주므로 차례로 처리한다
    const name = target(issue, lists.added, AIN.register);
    const r = await work[name](issue);
    lists[name] = plain(r.list);
    if (r.ok) changed.add(name);
    results.push({ number: issue.number, ok: r.ok, text: r.text });
    console.log(`#${issue.number} ${r.text}`);
  }
  changed.forEach((name) => fs.writeFileSync(path.join(root, `data/${name}.js`), serialize(lists[name], name)));
  fs.writeFileSync(RESULT, JSON.stringify(results));
  console.log(`요청 ${results.length}개를 처리했습니다.`);
}
async function close() {
  const results = fs.existsSync(RESULT) ? JSON.parse(fs.readFileSync(RESULT, 'utf8')) : [];
  for (const r of results) {
    await api(`issues/${r.number}/comments`, 'POST', { body: r.text });
    await api(`issues/${r.number}`, 'PATCH', { state: 'closed', state_reason: r.ok ? 'completed' : 'not_planned' });
  }
}
module.exports = { serialize, wanted, handle, handleDrop, handleFeed, target };
if (require.main === module) (process.argv[2] === 'close' ? close() : run()).catch((e) => { console.error(e.message); process.exitCode = 1; });
