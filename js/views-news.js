// 최신 동향: 자동으로 모은 국내외 AI 영상과 업데이트 단추
(function () {
  const { html, newest } = AIN.core;
  const D = AIN.data;
  const U = AIN.ui;
  const V = AIN.views;
  const LOAD_LIMIT = 15000;
  const COLLECT_LIMIT = 60000;

  // 이미 골라 소개한 영상과 교수자가 뺀 영상은 보이지 않는다.
  function collected() {
    const videos = new Set([...D.videos.filter((v) => !v.auto), ...D.dropped].map((v) => v.yt));
    const hidden = new Set(D.hidden.map((x) => x.id));
    return newest(D.latest.items.filter((x) => x.kind === 'video' && !hidden.has(x.id) && !videos.has(x.yt)));
  }
  const request = (action, x) => AIN.register.issueUrl(D.site.repo, action, AIN.register.cleanFeed(x).item);
  const row = (x) => html`<article class="video"><a href="${x.url}" target="_blank" rel="noopener"><span class="thumb"><img src="https://i.ytimg.com/vi/${x.yt}/hqdefault.jpg" alt="" loading="lazy" width="480" height="360"></span><h3>${x.title}<span class="sr"> (새 창)</span></h3></a>
    <p class="meta"><span>${U.REGION[x.region]}</span><span class="org">${x.org}</span><time datetime="${x.date}" title="${U.dateText(x.date)}">${U.when(x)}</time></p>
    <p class="row"><a class="pill small" href="#/picks?yt=${x.yt}" aria-label="추천 영상으로 등록" title="추천 영상으로 등록">${U.icon('picks')}<span>추천 등록</span></a>${U.cut(request('hide', x), '영상', 'small')}</p></article>`;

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
  // 내 컴퓨터에서 tools/serve.js로 열었을 때는 영상을 바로 모은다.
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
    const fileOk = await reload().then(() => true, (e) => { console.warn('업데이트 실패', e); return false; });
    return { all, added: collected().filter((x) => !known.has(x.id)).length, fileOk, at: D.latest.at };
  }
  function message({ all, added, fileOk, at }) {
    if (!fileOk) return '새 영상을 가져오지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주세요.';
    const base = added ? `새 영상 ${added}편을 추가했습니다.` : '새로 나온 영상이 없습니다.';
    return all ? base : `${base} ${at}에 모은 영상입니다.`;
  }

  const button = () => html`<button type="button" class="btn update" data-update>${U.icon('refresh')}<span>최신 영상 업데이트</span></button>`;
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
  const restoreBox = () => {
    const list = D.hidden.filter((x) => x.id.startsWith('y-'));
    return list.length ? html`<details class="register"><summary>뺀 영상 되돌리기 (교수자용)</summary><ul class="added-list">${list.map((x) => html`<li><span>${x.title}</span>${U.link(request('show', x), '되돌리기', 'pill')}</li>`)}</ul></details>` : '';
  };
  AIN.news = { message };

  V.news = () => {
    const body = html`<div class="row update-bar">${button()}<p class="checked">영상을 마지막으로 모은 때: ${D.latest.at}</p></div>
      <p class="feed-note" role="note"><strong>자동으로 모은 영상이며 내용을 검토하지 않았습니다.</strong> 과제에 쓰기 전에 끝까지 보고 출처를 확인하세요.</p>
      <form class="filters">${U.searchField('국내외 AI 영상 검색')}${U.select('region', '지역', U.REGION)}</form><p class="count" role="status"></p><div class="results"></div>${restoreBox()}`;
    return { title: '국내외 AI 동향', body: U.page('국내외 AI 동향', '국내외 AI 관련 영상을 최신순으로 모았습니다. 제목을 누르면 YouTube에서 열립니다.', body), mount: (root) => {
      U.liveList(root, collected(), ['title', 'org'], row, 'feed-grid');
      bind(root);
    } };
  };
  V.latest = V.news; // 예전 "새 자료" 주소로 들어와도 열린다
})();
