// 자료와 영상의 주소가 살아 있는지 확인한다. 실행: node tools/check-links.js
const { load } = require('../tests/load.js');
// 교수자가 등록한 영상은 더하고 뺀 영상은 없앤, 지금 사이트에 보이는 목록을 확인한다.
const D = load(['data/site.js', 'data/resources.js', 'data/weeks.js', 'data/videos.js', 'data/added.js', 'data/dropped.js', 'js/register.js']).data;
const AGENT = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/140 Safari/537.36';
const TIMEOUT = 20000;
const BLOCKED = [401, 403, 405, 412, 429];

// 논문은 출판사가 자동 접속을 막는 일이 많아 DOI 등록기관에서 실제로 있는 번호인지 확인한다.
const probe = (url) => url.replace(/^https:\/\/doi\.org\//, 'https://doi.org/api/handles/');

async function status(url) {
  try {
    const res = await fetch(url, { headers: { 'user-agent': AGENT }, signal: AbortSignal.timeout(TIMEOUT) });
    await res.body?.cancel();
    return { code: res.status, end: res.url };
  } catch (e) { return { code: 0, end: e.cause?.code || e.name }; }
}
// 한꺼번에 요청해 잠시 막힌 곳은 하나씩 다시 확인한다.
async function retry(items) {
  const out = [];
  for (const x of items) {
    if (x.code !== 0 && x.code < 500 && x.code !== 429) { out.push(x); continue; }
    await new Promise((r) => setTimeout(r, 1500));
    out.push({ ...x, ...(await status(x.url)) });
  }
  return out;
}
async function pool(jobs, size, run) {
  const queue = [...jobs];
  const out = [];
  await Promise.all(Array.from({ length: size }, async () => { while (queue.length) { const j = queue.shift(); out.push({ ...j, ...(await run(j.url)) }); } }));
  return out;
}
(async () => {
  const jobs = [...D.resources.map((r) => ({ id: r.id, url: probe(r.url) })),
    ...D.videos.map((v) => ({ id: v.id, url: `https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/watch?v=${v.yt}` }))];
  const all = await retry(await pool(jobs, 10, status));
  const ok = all.filter((x) => x.code >= 200 && x.code < 300);
  const blocked = all.filter((x) => BLOCKED.includes(x.code));
  const bad = all.filter((x) => !ok.includes(x) && !blocked.includes(x));
  console.log(`정상 ${ok.length}개 / 자동 확인이 막힌 곳 ${blocked.length}개 / 문제 ${bad.length}개`);
  blocked.forEach((x) => console.log(`직접 열어 확인: ${x.id} ${x.code} ${x.end}`));
  bad.forEach((x) => console.log(`문제: ${x.id} ${x.code} ${x.url} ${x.end}`));
  process.exitCode = bad.length ? 1 : 0;
})();
