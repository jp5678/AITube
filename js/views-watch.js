// 영상 시청 화면
(function () {
  const { html, stamps, duration } = AIN.core;
  const D = AIN.data;
  const U = AIN.ui;
  const SAVE_EVERY = 5; // 초
  const needsCaption = (v) => ['ko', 'auto'].includes(v.sub); // in은 화면에 이미 자막이 있다
  const isFile = () => location.protocol === 'file:';

  const row = (v, list, current) => html`<li class="${current ? 'current' : ''}"><a href="${U.watchUrl(v, list)}" ${current ? html`aria-current="true"` : ''}>${U.thumb(v)}<span class="mini-text"><strong>${v.title}</strong><span>${v.channel}</span><span>${[U.seen(v), U.when(v)].filter(Boolean).join(', ')}</span></span></a></li>`;

  function related(v) {
    const weeks = D.weeks.filter((w) => U.weekVideos(w).includes(v.id));
    const near = weeks.flatMap(U.weekVideos).map((id) => D.videos.find((x) => x.id === id));
    const same = D.videos.filter((x) => x.topic === v.topic);
    return [...new Set([...near, ...same, ...D.videos])].filter((x) => x.id !== v.id).slice(0, 10);
  }
  function aside(v, list) {
    const others = related(v);
    const panel = list ? html`<section class="queue"><h2>${list.name}</h2><p class="meta">${list.videos.indexOf(v) + 1} / ${list.videos.length}</p><ol>${list.videos.map((x) => row(x, list.id, x === v))}</ol></section>` : '';
    const rest = list ? others.filter((x) => !list.videos.includes(x)).slice(0, 6) : others;
    return html`<aside class="next">${panel}<h2>관련 영상</h2><ul>${rest.map((x) => row(x))}</ul></aside>`;
  }

  function embedUrl(v) {
    const past = AIN.state.get().history[v.id];
    const start = past && v.sec - past.pos > U.NEAR_END ? past.pos : 0;
    const params = new URLSearchParams({ enablejsapi: 1, autoplay: 1, rel: 0, hl: 'ko', start, origin: location.origin });
    if (needsCaption(v)) { params.set('cc_load_policy', 1); params.set('cc_lang_pref', 'ko'); }
    return `https://www.youtube-nocookie.com/embed/${v.yt}?${params}`;
  }
  const player = (v, url) => (isFile()
    ? html`<a class="play" href="${url}" target="_blank" rel="noopener">${U.thumb(v)}<b>YouTube에서 재생</b></a>`
    : html`<iframe src="${embedUrl(v)}" title="${v.title}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`);

  function connect(root, v, list) {
    const past = AIN.state.get().history[v.id];
    AIN.state.watch(v.id, past ? past.pos : 0, Date.now());
    const frame = root.querySelector('iframe');
    if (!frame) return;
    let saved = 0;
    AIN.player.mount(frame, {
      onTime: (t) => {
        if (Math.abs(t - saved) < SAVE_EVERY) return;
        saved = t;
        AIN.state.watch(v.id, t, Date.now());
      },
      onEnd: () => {
        AIN.state.watch(v.id, v.sec, Date.now());
        const next = list && list.videos[list.videos.indexOf(v) + 1];
        if (next) location.hash = U.watchUrl(next, list.id);
      }
    });
  }
  const jump = (sec) => { if (!AIN.player.seek(sec)) U.say('영상을 먼저 재생한 뒤 눌러 주세요.'); };

  function connectNote(root, v) {
    const area = root.querySelector('#note');
    const marks = root.querySelector('.marks');
    const draw = () => {
      const has = /\[\d{1,2}:\d{2}/.test(area.value);
      marks.hidden = !has;
      marks.innerHTML = has ? String(stamps(area.value)) : '';
    };
    const save = () => {
      if (!AIN.state.setVideoNote(v.id, area.value)) root.querySelector('#note-help').textContent = '브라우저 설정 때문에 저장되지 않습니다. 창을 닫기 전에 따로 복사해 두세요.';
      draw();
    };
    area.addEventListener('input', save);
    marks.addEventListener('click', (e) => { const b = e.target.closest('[data-seek]'); if (b) jump(Number(b.dataset.seek)); });
    root.querySelector('[data-stamp]').addEventListener('click', () => {
      const t = AIN.player.time();
      if (t === null) { U.say('영상을 먼저 재생한 뒤 눌러 주세요.'); return; }
      const gap = area.value && !area.value.endsWith('\n') ? '\n' : '';
      area.value += `${gap}[${duration(Math.floor(t))}] `;
      save();
      area.focus();
    });
    draw();
  }

  // 교수자용: GitHub 요청 화면을 연다. 저장소 주인의 요청만 반영되므로 학생이 눌러도 바뀌지 않는다.
  const manage = (v) => html`<details class="manage"><summary>영상 관리 (교수자용)</summary><p>빼면 홈, 주제별, 주차, 재생목록에서 함께 사라집니다. 열린 GitHub 화면에서 로그인한 뒤 초록색 "Create" 단추를 누르면 몇 분 뒤 반영됩니다. ${v.pick ? '다시 넣으려면 링크로 새로 등록하세요.' : '"추천 영상" 화면에서 되돌릴 수 있습니다.'}</p>
      <p class="row">${U.link(AIN.register.issueUrl(D.site.repo, 'remove', { yt: v.yt, title: v.title }), '이 영상 빼기', 'pill small cut')}</p></details>`;
  const debate = () => { const p = U.playlist('debate'); return p.videos.length ? html` <a href="${U.watchUrl(p.videos[0], p.id)}">찬반 재생목록</a>으로 다른 주장도 들어 보세요.` : ''; };

  AIN.views.watch = (route) => {
    const v = D.videos.find((x) => x.id === route.arg);
    if (!v) return AIN.views.missing();
    const found = U.playlist(route.query.list);
    const list = found && found.videos.includes(v) ? found : null;
    const url = `https://www.youtube.com/watch?v=${v.yt}`;
    const weeks = D.weeks.filter((w) => U.weekVideos(w).includes(v.id));
    const body = html`<div class="watch"><div class="watch-main"><div class="player">${player(v, url)}</div>
      <h1 tabindex="-1">${v.title}</h1>
      <div class="watch-bar"><p class="owner"><span class="avatar" aria-hidden="true">${v.channel.slice(0, 1)}</span><strong>${v.channel}</strong>${v.by ? html`<span class="by">${v.by}</span>` : ''}${U.pick(v)}</p>
        <div class="row">${U.toggle('liked', v.id)}${U.toggle('later', v.id)}${needsCaption(v) && !isFile() ? html`<button type="button" class="pill" data-korean>${U.icon('caption')}<span>한국어 자막</span></button>` : ''}${U.link(url, 'YouTube에서 보기', 'pill')}</div></div>
      <section class="box"><p class="meta strong">${U.facts([U.seen(v), v.date && `${U.when(v)} (${U.dateText(v.date)})`, duration(v.sec), v.level, v.sub ? `영어 음성, ${U.SUB[v.sub]}` : `${U.LANG[v.lang]} 음성`])}</p>
        <p>${v.summary}</p><p class="row">${weeks.map((w) => html`<a class="tag" href="#/week/${w.n}">${w.n}주 ${w.title}</a>`)}<a class="tag tag-int" href="#/topics">${D.site.topics[v.topic]}</a></p></section>
      ${v.topic === 'future' ? html`<aside class="box plain" role="note"><p>영상에 나오는 시기와 확률은 말하는 사람의 예측이며 확정된 사실이 아닙니다. 전문가의 의견도 크게 갈립니다.${debate()}</p></aside>` : ''}
      <section class="box ask"><h2>토론 질문</h2><p>${v.ask}</p></section>
      <section class="box plain"><h2><label for="note">내 학습노트</label></h2><p class="row"><button type="button" class="pill" data-stamp>${U.icon('later')}<span>현재 시간 넣기</span></button></p>
        <textarea id="note" rows="5" maxlength="5000" aria-describedby="note-help" placeholder="보면서 떠오른 생각이나 토론 질문의 답을 적어 보세요.">${AIN.state.get().videoNotes[v.id] || ''}</textarea>
        <div class="marks" hidden></div><p id="note-help" class="checked">이 브라우저에만 자동 저장됩니다. 환자 정보는 적지 마세요.</p></section>${manage(v)}</div>
      ${aside(v, list)}</div>`;
    return { title: v.title, body, mount: (root) => {
      connect(root, v, list);
      connectNote(root, v);
      const korean = root.querySelector('[data-korean]');
      if (korean) korean.addEventListener('click', () => U.say(AIN.player.korean(v.sub === 'auto' ? v.base : '') ? '한국어 자막을 요청했습니다. 안 나오면 재생 화면의 설정에서 자막을 고르세요.' : '영상을 먼저 재생한 뒤 눌러 주세요.'));
    } };
  };
})();
