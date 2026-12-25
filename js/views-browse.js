// 학습 도구, 통합 검색
(function () {
  const { html, newest, search } = AIN.core;
  const D = AIN.data;
  const U = AIN.ui;
  const V = AIN.views;
  const R_FIELDS = ['title', 'org', 'summary', 'why'];
  const V_FIELDS = ['title', 'channel', 'summary'];

  V.tools = () => {
    const group = (g) => html`<section class="shelf"><h2>${g.name}</h2><p>${g.note}</p>${g.tools.map((id) => U.resource(D.resources.find((r) => r.id === id)))}</section>`;
    return { title: '학습 도구', body: U.page('학습 도구', 'AI로 자료를 찾고, 읽고, 정리하는 학술연구지원 도구를 하는 일에 따라 모았습니다.', html`
      <aside class="box plain" role="note"><p><strong>AI의 요약과 답은 원문에서 다시 확인하세요.</strong> 환자 정보나 개인정보는 넣지 않습니다. 무료 범위와 요금은 자주 바뀌므로 가입 전에 확인하세요.</p></aside>
      ${D.toolGroups.map(group)}`) };
  };

  V.search = (route) => {
    const q = (route.query.q || '').trim();
    if (!q) return { title: '검색', body: U.page('검색', '위 검색창에 찾을 낱말을 입력하세요.', '') };
    const weeks = search(D.weeks, q, ['title', 'goal', 'points', 'activity']);
    const words = search(D.glossary, q, ['ko', 'en', 'def']);
    const res = newest(search(D.resources, q, R_FIELDS));
    const vids = search(D.videos, q, V_FIELDS);
    const total = weeks.length + words.length + res.length + vids.length;
    const body = total ? html`
      ${vids.length ? html`<h2>영상</h2>${U.grid(vids)}` : ''}
      ${weeks.length ? html`<h2>주차 학습</h2><ul class="links">${weeks.map((w) => html`<li><a href="#/week/${w.n}">${w.n}주 ${w.title}</a></li>`)}</ul>` : ''}
      ${words.length ? html`<h2>용어</h2><dl class="glossary">${words.map(AIN.ui.term)}</dl>` : ''}
      ${res.length ? html`<h2>소식, 논문, 도구</h2>${res.map((x) => U.resource(x))}` : ''}`
      : U.empty('찾은 자료가 없습니다. 더 짧은 낱말로 검색하거나 주차 학습에서 찾아보세요.');
    return { title: '검색', body: U.page(`"${q}" 검색 결과`, `${total}개를 찾았습니다.`, body) };
  };

  V.missing = () => ({ title: '찾을 수 없는 화면', body: U.page('찾을 수 없는 화면입니다', '주소가 바뀌었거나 잘못 입력되었습니다.', html`<p class="row"><a class="btn" href="#/">홈으로</a><a class="btn ghost" href="#/weeks">15주 학습 경로 보기</a></p>`) });
})();
