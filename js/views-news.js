// 최신 동향: 자동으로 모은 국내외 AI 소식과 골라서 요약한 자료, 업데이트 단추
(function () {
  const { html, newest } = AIN.core;
  const D = AIN.data;
  const U = AIN.ui;
  const V = AIN.views;
  const { tool, ...TYPES } = { ...D.site.types, video: '영상' };
  const LOAD_LIMIT = 15000;
  const COLLECT_LIMIT = 60000;
  const PER_REGION = 3; // 홈에 보여 줄 지역별 소식 수

  // 이미 골라 소개한 자료는 뺀다.
  function collected() {
    const urls = new Set(D.resources.map((r) => r.url));
    const videos = new Set(D.videos.map((v) => v.yt));
    return D.latest.items.filter((x) => !urls.has(x.url) && !videos.has(x.yt) && !(x.doi && urls.has(`https://doi.org/${x.doi}`))).map((x) => ({ ...x, type: x.kind }));
  }
  const trends = () => newest([...collected(), ...D.resources.filter((r) => r.type !== 'tool')]);
  const meta = (x) => html`<p class="meta"><span class="tag tag-${x.region}">${U.REGION[x.region]}</span><time datetime="${x.date}">${U.dateText(x.date)}</time><span>${x.org}</span><span>${TYPES[x.type]}</span></p>`;
  const row = (x) => (!x.kind ? U.resource(x) : html`<article class="entry fresh">${x.yt ? html`<a class="thumb" href="${x.url}" target="_blank" rel="noopener" tabindex="-1" aria-hidden="true"><img src="https://i.ytimg.com/vi/${x.yt}/hqdefault.jpg" alt="" loading="lazy" width="480" height="360"></a>` : ''}
    <div>${meta(x)}<h3>${U.link(x.url, x.title)}</h3></div></article>`);

  // 수집 파일을 다시 읽는다. 파일로 연 화면에서도 되도록 script 태그를 쓴다.
  const reload = () => new Promise((resolve, reject) => {
    const tag = document.createElement('script');
    const end = (done) => { clearTimeout(timer); tag.remove(); done(); };
    const timer = setTimeout(() => end(() => reject(new Error('수집 파일 응답 없음'))), LOAD_LIMIT);
    tag.src = `data/latest.js?t=${Date.now()}`;
    tag.onload = () => end(resolve);
    tag.onerror = () => end(() => reject(new Error('수집 파일을 읽지 못함')));
    document.head.append(tag);
  });
  // 내 컴퓨터에서 tools/serve.js로 열었을 때는 뉴스와 영상까지 바로 모은다.
  async function collect() {
    if (!['localhost', '127.0.0.1'].includes(location.hostname)) return false;
    try {
      const res = await fetch('update', { method: 'POST', headers: { 'x-aitube': '1' }, signal: AbortSignal.timeout(COLLECT_LIMIT) });
      return res.ok;
    } catch (e) { console.warn('바로 모으기 실패', e); return false; }
  }
  async function update() {
    const before = D.latest;
    const known = new Set(before.items.map((x) => x.id));
    const all = await collect();
    const getPapers = () => AIN.latest.fetchPapers((url) => fetch(url, { signal: AbortSignal.timeout(LOAD_LIMIT) }));
    const [file, papers] = await Promise.allSettled([reload(), all ? [] : getPapers()]);
    [file, papers].filter((r) => r.status === 'rejected').forEach((r) => console.warn('업데이트 일부 실패', r.reason));
    const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(Date.now());
    const found = papers.status === 'fulfilled' ? papers.value : [];
    D.latest = { ...D.latest, items: AIN.latest.merge([...before.items, ...D.latest.items], found, today) };
    return { all, added: collected().filter((x) => !known.has(x.id)).length, papersOk: papers.status === 'fulfilled', fileOk: file.status === 'fulfilled', at: D.latest.at };
  }
  function message({ all, added, papersOk, fileOk, at }) {
    if (!fileOk && !papersOk) return '새 자료를 가져오지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주세요.';
    const base = added ? `새 자료 ${added}개를 추가했습니다.` : '새로 나온 자료가 없습니다.';
    if (all) return base;
    return `${base} 뉴스와 영상은 ${at}에 모은 것입니다.${papersOk ? '' : ' 논문은 가져오지 못했으니 잠시 뒤 다시 눌러 주세요.'}`;
  }

  const button = () => html`<button type="button" class="btn update" data-update>${U.icon('refresh')}<span>최신 자료 업데이트</span></button>`;
  function bind(root) {
    const el = root.querySelector('[data-update]');
    el.addEventListener('click', async () => {
      el.disabled = true;
      el.querySelector('span').textContent = '가져오는 중';
      const result = await update();
      if (el.isConnected) {
        AIN.render();
        document.querySelector('[data-update]').focus({ preventScroll: true });
      }
      U.say(message(result));
    });
  }
  // 홈: 국내와 해외 소식을 같은 수로, 매체가 겹치지 않게 고른다.
  function headlines() {
    const news = trends().filter((x) => x.type === 'news');
    return ['kr', 'int'].flatMap((region) => news.filter((x) => x.region === region)
      .filter((x, i, list) => list.findIndex((y) => y.org === x.org) === i).slice(0, PER_REGION));
  }
  const strip = () => html`<section class="shelf"><h2>국내외 AI 동향 <a href="#/news">모두 보기</a> <small>${D.latest.at}에 모음</small></h2>
    <div class="news-strip">${headlines().map((x) => html`<article>${meta(x)}<h3>${U.link(x.url, x.title)}</h3></article>`)}</div></section>`;
  AIN.news = { button, bind, strip, headlines, message };

  V.news = () => {
    const body = html`<div class="row update-bar">${button()}<p class="checked">뉴스와 영상을 마지막으로 모은 때: ${D.latest.at}</p></div>
      <aside class="box plain" role="note"><p><strong>요약이 없는 소식은 자동으로 모은 것이며 내용을 검토하지 않았습니다.</strong> 과제에 쓰기 전에 원문을 읽고 출처를 확인하세요.</p></aside>
      <form class="filters">${U.searchField('국내외 AI 동향 검색')}${U.select('region', '지역', U.REGION)}${U.select('type', '자료 종류', TYPES)}</form><p class="count" role="status"></p><div class="results"></div>`;
    return { title: '국내외 AI 동향', body: U.page('국내외 AI 동향', '국내외 AI 뉴스, 영상, 정책, 연구를 최신순으로 모았습니다. 제목을 누르면 원문이 열립니다.', body), mount: (root) => {
      U.liveList(root, trends(), ['title', 'org', 'summary', 'why'], row, '');
      bind(root);
    } };
  };
  V.latest = V.news; // 예전 "새 자료" 주소로 들어와도 열린다
})();
