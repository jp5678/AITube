// 15주 학습, 퀴즈, 학습노트, 내 학습
(function () {
  const { html, grade, report, noteReport, duration } = AIN.core;
  const D = AIN.data;
  const U = AIN.ui;
  const V = AIN.views;
  const TOP = 5; // 로드맵 카드에 먼저 보이는 영상 수
  const findWeek = (arg) => D.weeks.find((w) => String(w.n) === arg);
  const pick = (list, ids) => ids.map((id) => list.find((x) => x.id === id)).filter(Boolean);
  const noted = () => [...D.videos, ...D.dropped, ...D.past]; // 교수자가 뺀 영상과 새 영상으로 바뀐 지난 영상에 적은 노트도 잃지 않게 한다
  const noteLink = (v) => (!D.videos.includes(v) ? `https://www.youtube.com/watch?v=${v.yt}` : U.watchUrl(v));
  U.term = (g) => html`<div><dt>${g.ko} <small lang="en">${g.en}</small></dt><dd>${g.def} <a href="#/week/${g.week}">${g.week}주</a></dd></div>`;

  V.weeks = () => {
    const st = AIN.state.get();
    const seen = (id) => Object.hasOwn(st.history, id);
    const all = [...new Set(D.weeks.flatMap(U.weekVideos))];
    const stat = (value, label) => html`<div><strong>${value}</strong><span>${label}</span></div>`;
    const item = (w) => (v) => html`<li class="${seen(v.id) ? 'seen' : ''}"><a href="${U.watchUrl(v, `week-${w.n}`)}">${v.title}</a>${v.auto ? html` <span class="new">새 영상</span>` : ''} <span>${[v.sec && duration(v.sec), seen(v.id) && '열어 봄'].filter(Boolean).join(', ')}</span></li>`;
    // 이 주차로 등록한 교수 추천, 필수 영상, 새 영상, 더 볼 영상 순으로 앞의 몇 편만 보이고 나머지는 접어 둔다.
    const ranked = (w) => {
      const main = (v) => v.pick && w.videos.includes(v.id); // 주차를 정하지 않은 추천 영상은 자동으로 들어온 것이라 올리지 않는다
      const list = pick(D.videos, U.weekVideos(w));
      return [...list.filter(main), ...list.filter((v) => !main(v))];
    };
    const more = (w, rest) => (rest.length ? html`<details class="more"><summary>더 볼 영상 ${rest.length}편${rest.some((v) => v.auto) ? html` <span class="new">새 영상</span>` : ''}</summary><ul>${rest.map(item(w))}</ul></details>` : '');
    const row = (w) => html`<li class="week-card"><div class="week-head"><a class="week-no" href="#/week/${w.n}">${w.n}주<small>${U.weekVideos(w).filter(seen).length}/${U.weekVideos(w).length}</small></a>
      <h3><a href="#/week/${w.n}">${w.title}</a>${st.done.includes(String(w.n)) ? html` <em class="stamp">완료</em>` : ''}</h3></div>
      <ul>${ranked(w).slice(0, TOP).map(item(w))}</ul>${more(w, ranked(w).slice(TOP))}</li>`;
    const stats = html`<div class="stats">${stat(`${all.filter(seen).length}/${all.length}`, '열어 본 영상')}${stat(`${Object.keys(st.quiz).length}/15`, '푼 퀴즈')}${stat(`${st.done.length}/15`, '마친 주차')}</div>`;
    const at = (D.weekly || {}).at;
    const updated = at ? ` 새 영상은 매주 일요일 저녁에 더합니다. (마지막 갱신 ${U.dateText(at.slice(0, 10))})` : '';
    const body = html`${D.site.phases.map((p) => html`<section class="shelf"><h2>${p.name} <small>${p.note}</small></h2><ol class="weeks">${D.weeks.filter((w) => w.n >= p.from && w.n <= p.to).map(row)}</ol></section>`)}`;
    return { title: '15주 로드맵', body: html`<div class="pinned">${U.page('15주 로드맵', `순서대로 보면 좋지만, 필요한 주차부터 시작해도 됩니다.${updated}`, stats)}</div>${body}` };
  };

  V.week = (route) => {
    const w = findWeek(route.arg);
    if (!w) return V.missing();
    const words = D.glossary.filter((g) => g.week === w.n);
    const prev = findWeek(String(w.n - 1));
    const next = findWeek(String(w.n + 1));
    const body = html`<section><h2>핵심 내용</h2><ul class="points">${w.points.map((p) => html`<li>${p}</li>`)}</ul></section>
      <section><h2>영상</h2>${U.grid(pick(D.videos, w.videos), `week-${w.n}`)}</section>
      ${w.fresh.length ? html`<section><h2>새로 모은 영상 <small>${w.fresh.length}편</small></h2><p>매주 일요일에 자동으로 모은 영상입니다. 교수님이 아직 검토하지 않았으니 출처를 확인하며 보세요.</p>${U.grid(pick(D.videos, w.fresh), `week-${w.n}`)}</section>` : ''}
      ${w.more.length ? html`<section><h2>더 볼 영상 <small>${w.more.length}편</small></h2><p>이번 주 주제와 관련된 영상입니다. 어려운 영상도 있으니 필요한 것만 골라 보세요.</p>${U.grid(pick(D.videos, w.more), `week-${w.n}`)}</section>` : ''}
      <section class="do"><h2>해 보기</h2><p>${w.activity}</p><p class="row"><a class="btn" href="#/lab">실습실 열기</a></p><h2>이야기해 보기</h2><p>${w.discuss}</p></section>
      <section><h2>읽을 자료</h2>${pick(D.resources, w.resources).map((x) => U.resource(x))}</section>
      ${words.length ? html`<section><h2>이번 주 용어</h2><dl class="glossary">${words.map((g) => html`<div><dt>${g.ko} <small lang="en">${g.en}</small></dt><dd>${g.def}</dd></div>`)}</dl></section>` : ''}
      <section><h2><label for="note">나의 메모</label></h2><textarea id="note" rows="5" maxlength="5000" aria-describedby="note-help">${AIN.state.get().notes[w.n] || ''}</textarea><p id="note-help" class="checked">이 브라우저에만 자동 저장됩니다. 환자 정보는 적지 마세요.</p></section>
      <p class="row">${U.toggle('done', String(w.n))}<a class="btn ghost" href="#/quiz/${w.n}">${w.n}주 퀴즈 풀기</a></p>
      <nav class="pager" aria-label="이전과 다음 주차">${prev ? html`<a href="#/week/${prev.n}">이전: ${prev.n}주 ${prev.title}</a>` : html`<span></span>`}${next ? html`<a href="#/week/${next.n}">다음: ${next.n}주 ${next.title}</a>` : ''}</nav>`;
    return { title: `${w.n}주 ${w.title}`, body: U.page(`${w.n}주 ${w.title}`, `학습 목표: ${w.goal}`, body),
      mount: (root) => root.querySelector('#note').addEventListener('input', (e) => {
        if (!AIN.state.setNote(w.n, e.target.value)) root.querySelector('#note-help').textContent = '브라우저 설정 때문에 저장되지 않습니다. 창을 닫기 전에 따로 복사해 두세요.';
      }) };
  };

  function showResult(root, week, questions) {
    const form = root.querySelector('form.quiz');
    const data = new FormData(form);
    const answers = questions.map((q, i) => (data.has(`q${i}`) ? Number(data.get(`q${i}`)) : undefined));
    const missing = answers.findIndex((a) => a === undefined);
    if (missing >= 0) {
      U.say(`${missing + 1}번 문제에 답해 주세요.`);
      form.querySelector(`[name=q${missing}]`).focus();
      return;
    }
    const result = grade(questions, answers);
    AIN.state.setQuiz(week.n, result.correct, result.total);
    form.querySelectorAll('fieldset').forEach((box, i) => {
      box.classList.add(result.results[i] ? 'right' : 'wrong');
      box.disabled = true;
      const note = result.results[i] ? '맞았습니다.' : `정답은 "${questions[i][1][questions[i][2]]}"입니다.`;
      box.insertAdjacentHTML('beforeend', String(html`<p class="explain"><strong>${note}</strong> ${questions[i][3]}</p>`));
    });
    const tip = result.correct === result.total ? '모두 맞혔습니다.' : '틀린 문제의 해설을 읽고 다시 풀어 보세요.';
    const out = root.querySelector('.score');
    out.innerHTML = String(html`<p tabindex="-1"><strong>${result.total}문제 중 ${result.correct}문제 정답</strong> ${tip}</p><p class="row"><button type="button" class="btn" data-retry>다시 풀기</button><a class="btn ghost" href="#/week/${week.n}">${week.n}주 학습으로</a></p>`);
    form.querySelector('[type=submit]').hidden = true;
    out.querySelector('[data-retry]').addEventListener('click', AIN.render);
    out.querySelector('p').focus();
  }

  V.quiz = (route) => {
    if (!route.arg) {
      const st = AIN.state.get();
      const rows = D.weeks.map((w) => html`<li><a href="#/quiz/${w.n}"><b>${w.n}</b><span><strong>${w.title}</strong><span>${D.quiz[w.n].length}문제</span></span></a>${st.quiz[w.n] ? html`<em class="stamp">${st.quiz[w.n].best}/${st.quiz[w.n].total}</em>` : ''}</li>`);
      return { title: '퀴즈', body: U.page('퀴즈', '성적에 들어가지 않는 자가 점검입니다. 여러 번 풀 수 있고 가장 높은 점수가 기록됩니다.', html`<ol class="path">${rows}</ol>`) };
    }
    const w = findWeek(route.arg);
    if (!w) return V.missing();
    const questions = D.quiz[w.n];
    const field = ([q, options], i) => html`<fieldset><legend>${i + 1}. ${q}</legend>${options.map((o, k) => html`<label class="option"><input type="radio" name="q${i}" value="${k}"><span>${o}</span></label>`)}</fieldset>`;
    return { title: `${w.n}주 퀴즈`, body: U.page(`${w.n}주 퀴즈`, w.title, html`<form class="quiz">${questions.map(field)}<button class="btn" type="submit">채점하기</button></form><div class="score"></div>`),
      mount: (root) => root.querySelector('form.quiz').addEventListener('submit', (e) => { e.preventDefault(); showResult(root, w, questions); }) };
  };

  const DOC_HELP = '문서 파일(.docx)로 받습니다. Google 드라이브에 올려 열면 Google 문서가 되고, Word나 한글에서도 열립니다.';
  function download(name, blocks) {
    const url = URL.createObjectURL(new Blob(AIN.docx.build(blocks), { type: AIN.docx.TYPE }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `${name}.docx` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  V.notes = () => {
    const st = AIN.state.get();
    const ofVideos = noted().filter((v) => (st.videoNotes[v.id] || '').trim());
    const ofWeeks = D.weeks.filter((w) => (st.notes[w.n] || '').trim());
    const note = (href, title, text) => html`<article class="note box plain"><h3><a href="${href}">${title}</a></h3><p>${text}</p></article>`;
    const body = ofVideos.length + ofWeeks.length ? html`<p class="row"><button type="button" class="btn" data-export>노트 내려받기</button></p><p class="checked">${DOC_HELP}</p>
      ${ofVideos.length ? html`<section class="shelf"><h2>영상 노트</h2>${ofVideos.map((v) => note(noteLink(v), v.title, st.videoNotes[v.id]))}</section>` : ''}
      ${ofWeeks.length ? html`<section class="shelf"><h2>주차 메모</h2>${ofWeeks.map((w) => note(`#/week/${w.n}`, `${w.n}주 ${w.title}`, st.notes[w.n]))}</section>` : ''}`
      : U.empty('작성한 노트가 없습니다. 영상 아래의 "내 학습노트"에 적으면 여기에 모입니다.');
    return { title: '학습노트', body: U.page('학습노트', '영상과 주차 학습에서 적은 글을 모았습니다.', body), mount: (root) => {
      const button = root.querySelector('[data-export]');
      if (button) button.addEventListener('click', () => download('나의_학습노트', noteReport(AIN.state.get(), D.weeks, noted())));
    } };
  };

  V.my = () => {
    const st = AIN.state.get();
    const res = D.resources.filter((r) => st.saved.includes(r.id));
    const body = html`${AIN.chart(st)}
      <p>15주 중 <strong>${st.done.length}주</strong>를 마쳤고, 영상 <strong>${D.videos.filter((v) => Object.hasOwn(st.history, v.id)).length}편</strong>을 열어 보았습니다.</p>
      <section class="shelf"><h2>저장한 자료</h2>${res.length ? res.map((r) => U.resource(r)) : U.empty('저장한 자료가 없습니다. 주차의 "읽을 자료"나 학습 도구에서 "저장"을 누르면 여기에 모입니다.')}</section>
      <section class="shelf"><h2>기록 관리</h2><p>기록은 지금 쓰는 브라우저에만 저장됩니다. 다른 기기로 옮겨지지 않으며, 공용 컴퓨터를 썼다면 마친 뒤 지우세요.</p><p class="row"><button type="button" class="btn" data-export>기록 내려받기</button><button type="button" class="btn danger" data-reset>기록 모두 지우기</button></p><p class="checked">${DOC_HELP}</p></section>`;
    return { title: '내 학습', body: U.page('내 학습', '', body), mount: (root) => {
      AIN.chart.place(root);
      root.querySelector('[data-export]').addEventListener('click', () => download('나의_학습_기록', report(AIN.state.get(), D.weeks, noted())));
      root.querySelector('[data-reset]').addEventListener('click', () => {
        if (!window.confirm('시청 기록, 점수, 좋아요, 저장한 자료, 노트를 모두 지울까요? 되돌릴 수 없습니다.')) return;
        const kept = AIN.state.reset();
        AIN.render();
        U.say(kept ? '기록을 지웠습니다.' : '화면의 기록만 지웠습니다. 브라우저 저장소에 접근할 수 없습니다.');
      });
    } };
  };
})();
