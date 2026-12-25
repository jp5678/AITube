// 학습 기록지: 활력징후 그래프처럼 15주의 퀴즈 점수와 완료 여부를 보여 준다.
AIN.chart = function (state) {
  const { html } = AIN.core;
  const { weeks, site } = AIN.data;
  const W = 900, TOP = 14, H = 150, COL = W / weeks.length;
  const x = (n) => (n - 0.5) * COL;
  const y = (rate) => TOP + (1 - rate) * H;
  const points = weeks.filter((w) => state.quiz[w.n])
    .map((w) => ({ n: w.n, q: state.quiz[w.n], px: x(w.n), py: y(state.quiz[w.n].best / state.quiz[w.n].total) }));
  const grid = [0, 0.25, 0.5, 0.75, 1].map((r) => html`<line class="${r === 0 ? 'base' : ''}" x1="0" x2="${W}" y1="${y(r)}" y2="${y(r)}"/>`);
  const cell = (w) => {
    const done = state.done.includes(String(w.n));
    const q = state.quiz[w.n];
    const label = `${w.n}주 ${w.title}${done ? ', 학습 완료' : ''}${q ? `, 퀴즈 ${q.best}/${q.total}` : ''}`;
    return html`<a href="#/week/${w.n}" class="${done ? 'done' : ''} ${w.n === site.currentWeek ? 'now' : ''}" aria-label="${label}" title="${label}"><span>${w.n}</span></a>`;
  };
  return html`<figure class="sheet">
    <figcaption><strong>나의 학습 기록지</strong><span class="key key-q">퀴즈 최고 점수</span><span class="key key-d">학습 완료</span></figcaption>
    <div class="plot"><div class="axis" aria-hidden="true"><span>100%</span><span>50%</span><span>0%</span></div>
      <div class="plot-area"><svg viewBox="0 0 ${W} ${H + TOP * 2}" preserveAspectRatio="none" aria-hidden="true">
        <g class="grid">${grid}${weeks.map((w) => html`<line x1="${x(w.n) + COL / 2}" x2="${x(w.n) + COL / 2}" y1="0" y2="${H + TOP * 2}"/>`)}</g>
        <polyline points="${points.map((p) => `${p.px},${p.py}`).join(' ')}"/></svg>
        ${points.map((p) => html`<i class="dot" data-x="${(p.px / W) * 100}" data-y="${(p.py / (H + TOP * 2)) * 100}"></i>`)}
        ${points.length ? '' : html`<p class="hint">퀴즈를 풀면 점수가 이곳에 선으로 이어집니다.</p>`}
      </div></div>
    <nav class="weeks-row" aria-label="주차 바로가기">${weeks.map(cell)}</nav>
    <div class="phases">${site.phases.map((p) => html`<span>${p.name} <small>${p.from}~${p.to}주</small></span>`)}</div>
  </figure>`;
};
AIN.chart.place = (root) => root.querySelectorAll('.dot').forEach((d) => {
  d.style.left = `${d.dataset.x}%`;
  d.style.top = `${d.dataset.y}%`;
});
