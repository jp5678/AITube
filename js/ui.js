// 여러 화면에서 함께 쓰는 조각
AIN.views = {};
AIN.ui = (function () {
  const { html, duration, compact, ago } = AIN.core;
  const D = AIN.data;
  const site = D.site;
  const LANG = { ko: '한국어', en: '영어' };
  const SUB = { ko: '한국어 자막', in: '한국어 자막', auto: '자동 번역 자막' };
  const REGION = { kr: '국내', int: '해외' };

  const icon = (name) => html`<svg class="ico" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const page = (title, lead, body) => html`<header class="page-head"><h1 tabindex="-1">${title}</h1>${lead ? html`<p class="lead">${lead}</p>` : ''}</header>${body}`;
  const link = (url, text, cls) => html`<a class="${cls || ''}" href="${url}" target="_blank" rel="noopener">${text}<span class="sr"> (새 창)</span></a>`;
  const empty = (text) => html`<p class="empty">${text}</p>`;

  const LABELS = { saved: ['저장', '저장됨'], liked: ['좋아요', '좋아요 표시함'], later: ['나중에 보기', '나중에 보기에 담음'], done: ['이번 주 학습 완료', '학습 완료함'] };
  const ICONS = { saved: 'later', liked: 'liked', later: 'later', done: 'check' };
  const toggle = (list, id) => {
    const on = AIN.state.has(list, id);
    return html`<button type="button" class="pill" data-toggle="${list}" data-id="${id}" aria-pressed="${on ? 'true' : 'false'}">${icon(ICONS[list])}<span>${LABELS[list][on ? 1 : 0]}</span></button>`;
  };

  const dateText = (d) => (d ? d.replace(/-/g, '. ') : '');
  const resource = (r) => html`<article class="entry">
    <p class="meta"><span class="tag tag-${r.region}">${REGION[r.region]}</span>${r.date ? html`<time datetime="${r.date}">${dateText(r.date)}</time>` : ''}<span>${r.org}</span><span>${site.types[r.type]}</span><span>${site.topics[r.topic]}</span></p>
    <h3>${link(r.url, r.title)}</h3>
    <p>${r.summary}</p>
    <p class="why"><strong>왜 중요할까요?</strong> ${r.why}</p>
    <div class="row">${toggle('saved', r.id)}<span class="checked">${dateText(r.checked)} 확인 (${r.basis})</span></div></article>`;

  const NEAR_END = 15;
  const watched = (v) => {
    const h = AIN.state.get().history[v.id];
    if (!h || !v.sec) return ''; // 자동으로 모은 영상은 길이를 모를 수 있다
    const rate = Math.min(100, Math.max(4, Math.round((h.pos / v.sec) * 100)));
    return html`<progress max="100" value="${v.sec - h.pos < NEAR_END ? 100 : rate}">${rate}% 시청</progress>`;
  };
  const thumb = (v) => html`<span class="thumb"><img src="https://i.ytimg.com/vi/${v.yt}/hqdefault.jpg" alt="" loading="lazy" width="480" height="360"><span class="badge ${v.sub ? '' : 'badge-ko'}">${v.sub ? SUB[v.sub] : LANG[v.lang]}</span>${v.sec ? html`<span class="time">${duration(v.sec)}</span>` : ''}${watched(v)}</span>`;
  const watchUrl = (v, list) => `#/watch/${v.id}${list ? `?list=${list}` : ''}`;
  // 등록한 영상은 조회수나 게시일을 모를 수 있다. 모르면 표시하지 않는다.
  const seen = (v) => (v.views ? `조회수 ${compact(v.views)}회` : '');
  const when = (v) => (v.date ? ago(v.date) : '');
  const pick = (v) => (v.pick ? html` <span class="pick">교수 추천</span>` : v.auto ? html` <span class="new">새 영상</span>` : '');
  const facts = (list) => list.filter(Boolean).map((x) => html`<span>${x}</span>`);
  // 교수자용 빼기: GitHub 요청 화면을 연다. 저장소 주인의 요청만 반영되므로 학생이 눌러도 바뀌지 않는다.
  const cut = (href, what, cls) => html`<a class="pill ${cls || ''} cut" href="${href}" target="_blank" rel="noopener" title="교수자용: 열린 GitHub 화면에서 Create를 누르면 사이트에서 빠집니다" aria-label="이 ${what} 빼기 (교수자용, 새 창)">${icon('trash')}<span>빼기</span></a>`;
  const cutVideo = (v, cls) => cut(AIN.register.issueUrl(D.site.repo, 'remove', { yt: v.yt, title: v.title }), '영상', cls);
  const video = (v, list, extra) => html`<article class="video"><a href="${watchUrl(v, list)}">${thumb(v)}<h3>${v.title}</h3></a>
    <p class="channel">${v.channel}${v.by ? html` <span class="by">${v.by}</span>` : ''}${pick(v)}</p>
    <p class="meta">${facts([seen(v), when(v), v.level])}</p>${extra || ''}</article>`;
  const grid = (videos, list) => html`<div class="video-grid">${videos.map((v) => video(v, list))}</div>`;
  const shelf = (title, note, videos, list) => (videos.length ? html`<section class="shelf"><h2>${title}${note ? html` <small>${note}</small>` : ''}</h2><div class="video-grid lane">${videos.map((v) => video(v, list))}</div></section>` : '');

  const select = (name, label, options, first) => html`<label class="field"><span>${label}</span><select name="${name}"><option value="">${first || '전체'}</option>${Object.entries(options).map(([k, t]) => html`<option value="${k}">${t}</option>`)}</select></label>`;
  const searchField = (label) => html`<label class="field grow"><span>${label}</span><input type="search" name="q" autocomplete="off"></label>`;

  // 조건을 바꾸면 결과 목록만 새로 그린다. (입력 중인 칸은 그대로 유지)
  function liveList(root, items, fields, draw, cls) {
    const form = root.querySelector('form.filters');
    const out = root.querySelector('.results');
    const count = root.querySelector('.count');
    const update = () => {
      const { q, ...rest } = Object.fromEntries(new FormData(form));
      const found = AIN.core.search(AIN.core.filter(items, rest), q, fields);
      count.textContent = `${found.length}편`;
      out.className = `results ${found.length ? cls : ''}`;
      out.innerHTML = String(found.length ? html`${found.map((x) => draw(x))}` : empty('조건에 맞는 영상이 없습니다. 검색어를 줄이거나 조건을 "전체"로 바꿔 보세요.'));
    };
    form.addEventListener('input', update);
    form.addEventListener('submit', (e) => e.preventDefault());
    update();
  }

  const privacyNotice = () => html`<aside class="alert" role="note"><strong>환자 정보는 AI에 입력하지 않습니다.</strong> 이름을 지워도 진단, 날짜, 병동이 합쳐지면 누구인지 드러날 수 있습니다. 실습에는 가상의 사례만 사용하세요.</aside>`;

  async function copy(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* 권한이 없으면 아래 방식으로 다시 시도 */ }
    const area = document.createElement('textarea');
    area.value = text;
    document.body.append(area);
    area.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    area.remove();
    return ok;
  }
  function say(text) {
    const box = document.getElementById('toast');
    box.textContent = text;
    box.classList.add('show');
    clearTimeout(say.timer);
    say.timer = setTimeout(() => box.classList.remove('show'), 3000);
  }
  const copyAndSay = async (text) => say((await copy(text)) ? '복사했습니다.' : '복사하지 못했습니다. 글을 직접 선택해 복사하세요.');

  const weekVideos = (w) => [...w.videos, ...w.fresh, ...w.more]; // 필수 영상, 새로 모은 영상, 더 볼 영상
  // 재생목록 찾기: week-3 처럼 주차 번호이거나 data/playlists.js의 id
  function playlist(id) {
    const week = /^week-(\d+)$/.exec(id || '');
    const w = week && D.weeks.find((x) => x.n === Number(week[1]));
    const p = w ? { id, name: `${w.n}주 ${w.title}`, desc: w.goal, videos: weekVideos(w) } : D.playlists.find((x) => x.id === id);
    return p ? { ...p, videos: p.videos.map((v) => D.videos.find((x) => x.id === v)).filter(Boolean) } : null;
  }

  return { seen, when, pick, facts, icon, page, link, empty, toggle, LABELS, resource, video, cut, cutVideo, grid, shelf, thumb, watchUrl, weekVideos, playlist, select, searchField, liveList, privacyNotice, copyAndSay, say, dateText, LANG, SUB, REGION, NEAR_END };
})();
