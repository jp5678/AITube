// 추천 영상과 교수자용 영상 등록 화면. 링크를 읽어 분류까지 채우고, 저장은 GitHub에 로그인한 저장소 주인만 할 수 있다.
(function () {
  const { html, duration } = AIN.core;
  const R = AIN.register;
  const D = AIN.data;
  const U = AIN.ui;
  const PLAYER = 'https://www.youtube-nocookie.com';
  const WAIT = 12000; // 재생기의 답을 기다리는 시간
  const NO_WEEK = '주제에 맞게 자동 분류';

  async function readTitle(yt) {
    const res = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${yt}`)}`, { signal: AbortSignal.timeout(WAIT) });
    if (!res.ok) throw new Error('이 영상을 찾을 수 없습니다. 비공개이거나 삭제된 영상일 수 있습니다.');
    const data = await res.json();
    return { title: String(data.title || ''), channel: String(data.author_name || '') };
  }
  // 미리보기 재생기를 띄워 길이와 사이트 안 재생 가능 여부를 확인한다.
  function readLength(frame, yt) {
    return new Promise((resolve, reject) => {
      const finish = (act, value) => { clearInterval(hello); clearTimeout(limit); window.removeEventListener('message', receive); act(value); };
      const receive = (e) => {
        if (e.origin !== PLAYER || e.source !== frame.contentWindow) return;
        let data;
        try { data = JSON.parse(e.data); } catch (err) { return; } // 재생기와 관계없는 메시지
        if (!data) return;
        if (data.event === 'onError') finish(reject, new Error('이 영상은 다른 사이트에서 재생할 수 없게 설정되어 있습니다. 다른 영상을 골라 주세요.'));
        else if (data.info && data.info.duration > 0) finish(resolve, Math.round(data.info.duration));
      };
      const hello = setInterval(() => frame.contentWindow && frame.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), PLAYER), 250);
      const limit = setTimeout(() => finish(reject, new Error('영상 길이를 읽지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주세요. 실시간 방송은 등록할 수 없습니다.')), WAIT);
      window.addEventListener('message', receive);
      frame.src = `${PLAYER}/embed/${yt}?${new URLSearchParams({ enablejsapi: 1, origin: location.origin })}`;
    });
  }

  const option = (value, text, now) => html`<option value="${value}" ${String(value) === String(now) ? html`selected` : ''}>${text}</option>`;
  const pickOne = (name, label, pairs, now) => html`<label class="field"><span>${label}</span><select name="${name}">${pairs.map(([k, t]) => option(k, t, now))}</select></label>`;
  const text = (name, label, value, max, hint) => html`<label class="field"><span>${label}</span><input name="${name}" value="${value}" maxlength="${max}" placeholder="${hint || ''}" autocomplete="off"></label>`;
  function details(found, guess) {
    const note = guess.sure ? `${guess.week}주차, ${D.site.topics[guess.topic]}(으)로 분류했습니다. 다르면 아래에서 바꾸세요.` : '제목만으로는 분류하지 못했습니다. 주제를 골라 주세요. 주차는 고르지 않으면 주제에 맞게 들어갑니다.';
    return html`<p role="note"><strong>${note}</strong></p><p class="meta"><span>${found.channel}</span><span>${duration(found.sec)}</span></p>
      ${text('title', '제목', found.title, R.LIMIT.title)}
      <div class="choices">${pickOne('topic', '주제', Object.entries(D.site.topics), guess.topic)}${pickOne('week', '주차', [[0, NO_WEEK], ...D.weeks.map((w) => [w.n, `${w.n}주 ${w.title}`])], guess.week)}
        ${pickOne('level', '수준', R.LEVELS.map((x) => [x, x]), guess.level)}${pickOne('lang', '영상 언어', Object.entries(U.LANG), guess.lang)}</div>
      ${text('summary', '한 줄 소개 (선택)', '', R.LIMIT.summary, '비워 두면 기본 문장이 들어갑니다')}${text('ask', '토론 질문 (선택)', '', R.LIMIT.ask, '비워 두면 주제에 맞는 질문이 들어갑니다')}
      <button type="submit" class="btn">GitHub에서 등록 마치기</button>`;
  }
  const goneList = () => html`<ul class="added-list">${D.dropped.map((v) => html`<li><span>${v.title}</span>${U.link(R.issueUrl(D.site.repo, 'restore', { yt: v.yt, title: v.title }), '되돌리기', 'pill')}</li>`)}</ul>`;
  const cards = (list) => html`<div class="video-grid">${list.map((v) => U.video(v, '', html`<p class="row">${U.cutVideo(v, 'small')}</p>`))}</div>`;

  function connect(root) {
    const find = root.querySelector('[data-find]');
    const save = root.querySelector('[data-save]');
    const status = root.querySelector('.status');
    let frame = root.querySelector('iframe');
    // 앞 영상의 늦은 답이 섞이지 않도록 확인할 때마다 재생기를 새로 만든다.
    const renew = () => { const next = frame.cloneNode(); next.removeAttribute('src'); next.hidden = true; frame.replaceWith(next); frame = next; };
    let found = null;
    async function look() {
      const yt = R.videoId(new FormData(find).get('url'));
      save.hidden = true;
      if (location.protocol === 'file:') { status.textContent = '파일로 연 화면에서는 등록할 수 없습니다. 인터넷에 올린 사이트에서 등록해 주세요.'; return; }
      renew();
      if (!yt) { status.textContent = '유튜브 영상 주소를 붙여 넣어 주세요. 재생목록이나 채널 주소는 쓸 수 없습니다.'; return; }
      const old = D.videos.find((v) => v.yt === yt);
      if (old) { status.innerHTML = String(html`이미 있는 영상입니다: <a href="${U.watchUrl(old)}">${old.title}</a>`); return; }
      if (D.dropped.some((v) => v.yt === yt)) { status.textContent = '사이트에서 뺀 영상입니다. 아래의 "뺀 영상 되돌리기"를 이용해 주세요.'; return; }
      status.textContent = '영상을 확인하는 중입니다.';
      frame.hidden = false;
      const [info, sec] = await Promise.all([readTitle(yt), readLength(frame, yt)]);
      found = { yt, sec, ...info };
      status.textContent = '';
      save.innerHTML = String(details(found, R.classify(found.title)));
      save.hidden = false;
    }
    find.addEventListener('submit', async (e) => {
      e.preventDefault();
      const button = find.querySelector('button');
      button.disabled = true;
      try { await look(); } catch (err) {
        console.warn('영상을 확인하지 못했습니다.', err);
        renew();
        status.textContent = /[가-힣]/.test(err.message) ? err.message : '영상을 확인하지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주세요.';
      } finally { button.disabled = false; }
    });
    save.addEventListener('submit', (e) => {
      e.preventDefault();
      const form = Object.fromEntries(new FormData(save));
      const { item, errors } = R.clean({ ...found, ...form, week: Number(form.week) }, D);
      if (errors.length) { status.textContent = errors.join(' '); return; }
      window.open(R.issueUrl(D.site.repo, 'add', item), '_blank', 'noopener');
      status.textContent = '새 창의 GitHub 화면에서 초록색 "Create" 단추를 누르면 등록됩니다. 몇 분 뒤 사이트를 새로고침하면 나옵니다.';
    });
  }

  const registerBox = (picks, url) => html`<details class="register" ${picks.length && !url ? '' : html`open`}><summary>영상 등록하기 (교수자용)</summary>
      <p>유튜브 링크를 붙여 넣으면 주제와 주차를 자동으로 고릅니다.</p>
      <form data-find class="link-row"><label class="field"><span>유튜브 링크</span><input name="url" inputmode="url" value="${url}" placeholder="https://youtu.be/..." autocomplete="off" required></label><button type="submit" class="btn">확인</button></form>
      <p class="status" role="status"></p>
      <iframe class="preview" title="등록할 영상 미리보기" allow="encrypted-media; fullscreen" referrerpolicy="strict-origin-when-cross-origin" hidden></iframe>
      <form data-save hidden></form>
      <section><h2>등록 방법</h2><ol class="points"><li>유튜브 링크를 붙여 넣고 "확인"을 누릅니다.</li><li>주제와 주차를 살펴보고 "GitHub에서 등록 마치기"를 누릅니다.</li><li>GitHub에 로그인한 뒤 초록색 "Create" 단추를 누릅니다. 저장소 주인이 올린 요청만 반영됩니다.</li></ol>
        <p>요청 내용은 GitHub에 공개되므로 학생이나 환자의 정보는 적지 마세요.</p></section>
      ${D.dropped.length ? html`<section><h2>뺀 영상 되돌리기</h2>${goneList()}</section>` : ''}</details>`;
  // 최신 동향의 "추천 영상으로 등록"을 누르면 #/picks?yt=영상번호 로 들어온다. 이때는 등록 칸을 위에 펴고 바로 확인한다.
  AIN.views.picks = (route) => {
    const yt = (route && route.query.yt) || '';
    const url = R.videoId(`https://youtu.be/${yt}`) ? `https://youtu.be/${yt}` : '';
    const mount = (root) => { connect(root); if (url) root.querySelector('[data-find]').requestSubmit(); };
    const picks = D.videos.filter((v) => v.pick);
    return { title: '추천 영상', mount, body: U.page('추천 영상', '교수님이 직접 고른 영상입니다.', html`${url ? registerBox(picks, url) : ''}${picks.length ? cards(picks) : U.empty('아직 추천 영상이 없습니다.')}${url ? '' : registerBox(picks, '')}`) };
  };
})();
