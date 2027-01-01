// 홈, 주제별, 재생목록, 좋아요, 나중에 보기, 시청 기록
(function () {
  const { html, filter, order, length } = AIN.core;
  const D = AIN.data;
  const U = AIN.ui;
  const V = AIN.views;
  const LENGTHS = { short: '5분 이하', mid: '5~20분', long: '20분 이상' };
  const VOICE = { ko: '한국어 영상', en: '영어 영상' };
  const LEVELS = { 입문: '입문', 중급: '중급', 심화: '심화' };
  const find = (ids) => ids.map((id) => D.videos.find((v) => v.id === id)).filter(Boolean);
  const rows = () => D.videos.map((v) => ({ ...v, size: length(v.sec) }));

  function unfinished() {
    const { history } = AIN.state.get();
    return find(AIN.state.recent()).filter((v) => history[v.id].pos > 5 && v.sec - history[v.id].pos > U.NEAR_END).slice(0, 4);
  }
  const chip = (value, label) => html`<label class="chip"><input type="radio" name="topic" value="${value}" ${value ? '' : html`checked`}><span>${label}</span></label>`;

  V.home = () => {
    const week = D.weeks.find((w) => w.n === D.site.currentWeek) || D.weeks[0];
    const list = `week-${week.n}`;
    const collectedOn = ((D.weekly || {}).at || '').slice(0, 10); // 15주 로드맵의 새 영상을 모은 날
    const body = html`<header class="hero"><h1 tabindex="-1">간호대학생을 위한<br>「${D.site.course}」 영상&nbsp;큐레이션</h1>
        <p>국내외 영상 ${D.videos.length}편을 골라 15주 수업과 주제별로 묶었습니다. 영상마다 요약과 토론 질문이 있습니다.</p>
        ${collectedOn ? html`<p class="hero-date">최종 영상 수집일: <time datetime="${collectedOn}">${U.dateText(collectedOn)}</time></p>` : ''}</header>
      <form class="filters home-filters"><div class="chips" role="radiogroup" aria-label="주제">${chip('', '전체')}${Object.entries(D.site.topics).map(([k, t]) => chip(k, t))}</div>
        ${U.select('lang', '언어', VOICE)}${U.select('level', '수준', LEVELS)}${U.select('size', '길이', LENGTHS)}${U.select('sort', '정렬', { views: '조회수 순', short: '짧은 순' }, '최신순')}</form>
      <div class="shelves">${U.shelf('추천 영상', '', D.videos.filter((v) => v.pick).slice(0, 8))}${U.shelf('이어서 보기', '', unfinished())}${U.shelf(`이번 주: ${week.title}`, '', U.playlist(list).videos, list)}
        ${U.shelf('AI와 인류의 미래', 'AGI와 초지능의 뜻부터 경고와 반론까지', U.playlist('agi').videos.concat(U.playlist('debate').videos.slice(0, 4), U.playlist('future').videos))}
        </div>
      <section class="shelf"><h2>모든 영상 <small class="count" role="status"></small></h2><div class="results"></div></section>`;
    return { title: '홈', body, mount: (root) => {
      const form = root.querySelector('form');
      const update = () => {
        const { sort, ...rest } = Object.fromEntries(new FormData(form));
        const found = order(filter(rows(), rest), sort);
        root.querySelector('.shelves').hidden = Boolean(sort) || Object.values(rest).some(Boolean);
        root.querySelector('.count').textContent = `${found.length}편`;
        root.querySelector('.results').innerHTML = String(found.length ? U.grid(found) : U.empty('조건에 맞는 영상이 없습니다. 조건을 하나씩 "전체"로 바꿔 보세요.'));
      };
      form.addEventListener('input', update);
      form.addEventListener('submit', (e) => e.preventDefault());
      update();
    } };
  };

  V.topics = () => ({ title: '주제별', body: U.page('주제별', '관심 있는 주제의 영상을 모아 봅니다.', Object.entries(D.site.topics).map(([k, t]) => {
    const vids = order(D.videos.filter((v) => v.topic === k), 'views');
    return U.shelf(t, `${vids.length}편`, vids);
  })) });

  const stack = (p) => html`<article class="stack"><a href="${U.watchUrl(p.videos[0], p.id)}"><span class="thumb"><img src="https://i.ytimg.com/vi/${p.videos[0].yt}/hqdefault.jpg" alt="" loading="lazy" width="480" height="360"><span class="stack-count">${U.icon('playlists')}영상 ${p.videos.length}개</span></span><h3>${p.name}</h3></a><p class="meta">${p.desc}</p></article>`;
  const stacks = (ids) => ids.map(U.playlist).filter((p) => p.videos.length).map(stack); // 영상이 모두 빠진 목록은 보이지 않는다
  V.playlists = () => ({ title: '재생목록', body: U.page('재생목록', '순서대로 이어 보는 영상 묶음입니다. 한 편이 끝나면 다음 영상으로 넘어갑니다.', html`
    <section class="shelf"><h2>골라 묶은 목록</h2><div class="video-grid">${stacks(D.playlists.map((p) => p.id))}</div></section>
    <section class="shelf"><h2>주차별 목록</h2><div class="video-grid">${stacks(D.weeks.map((w) => `week-${w.n}`))}</div></section>`) });

  const shelfPage = (title, videos, hint, extra) => ({ title, body: U.page(title, videos.length ? `영상 ${videos.length}편` : '', html`${videos.length ? html`${extra || ''}${U.grid(videos)}` : U.empty(hint)}`) });
  V.liked = () => shelfPage('좋아요', find([...AIN.state.get().liked].reverse()), '좋아요를 누른 영상이 없습니다. 영상 아래의 "좋아요"를 누르면 여기에 모입니다.');
  V.later = () => shelfPage('나중에 보기', find([...AIN.state.get().later].reverse()), '담아 둔 영상이 없습니다. 영상 아래의 "나중에 보기"를 누르면 여기에 모입니다.');
  V.history = () => ({ ...shelfPage('시청 기록', find(AIN.state.recent()), '아직 본 영상이 없습니다. 홈에서 영상을 골라 보세요.', html`<p class="row"><button type="button" class="pill" data-forget>시청 기록 지우기</button></p>`),
    mount: (root) => {
      const button = root.querySelector('[data-forget]');
      if (button) button.addEventListener('click', () => { if (window.confirm('시청 기록을 모두 지울까요? 되돌릴 수 없습니다.')) { AIN.state.forget(); AIN.render(); } });
    } });
})();
