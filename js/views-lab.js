// 실습실: 프롬프트 작성, 오류 찾기, 검증 체크리스트, AI 활용 표기문
(function () {
  const { html, prompt, disclosure, privacy } = AIN.core;
  const L = AIN.data.labs;
  const U = AIN.ui;
  const TABS = { prompt: '프롬프트 작성', errors: 'AI 답변 오류 찾기', check: '검증 체크리스트', disclosure: 'AI 활용 표기문' };
  const input = (name, label, help, value) => html`<label class="field"><span>${label}</span><textarea name="${name}" rows="2" maxlength="1000" placeholder="${help}">${value || ''}</textarea></label>`;
  const output = (label) => html`<div class="output"><h2>${label}</h2><p class="warn" role="alert" hidden></p><pre></pre><button type="button" class="btn" data-copy>복사하기</button></div>`;

  // 입력할 때마다 결과를 새로 만들고 개인정보로 보이는 글을 경고한다.
  function liveOutput(root, build) {
    const form = root.querySelector('form.builder');
    const pre = root.querySelector('.output pre');
    const warn = root.querySelector('.warn');
    const update = () => {
      pre.textContent = build(Object.fromEntries(new FormData(form)));
      const found = privacy(pre.textContent);
      warn.hidden = !found.length;
      warn.textContent = found.length ? `개인정보로 보이는 내용이 있습니다: ${found.join(', ')}. 지운 뒤 사용하세요.` : '';
      root.querySelector('[data-copy]').disabled = found.length > 0;
    };
    form.addEventListener('input', update);
    form.addEventListener('submit', (e) => e.preventDefault());
    root.querySelector('[data-copy]').addEventListener('click', () => U.copyAndSay(pre.textContent));
    update();
    return update;
  }

  const labs = {
    prompt: () => {
      const first = L.prompts[0];
      return { body: html`<p>상황을 고르면 예시가 채워집니다. 내용을 바꾼 뒤 복사해 AI에 붙여 넣고, 결과를 비교해 보세요.</p>
        <div class="two"><form class="builder"><label class="field"><span>상황 예시</span><select data-preset>${L.prompts.map((p) => html`<option value="${p.id}">${p.name}</option>`)}</select></label>
        ${input('role', '역할', '누구의 입장에서 답할까요?', first.role)}${input('context', '상황', '누구를 위한, 어떤 상황인가요?', first.context)}${input('task', '요청', '무엇을 해 주기를 바라나요?', first.task)}${input('rules', '조건', '꼭 지켜야 할 것은?', first.rules)}${input('format', '형식', '표, 목록, 분량 등', first.format)}</form>
        <div>${output('완성된 프롬프트')}<p class="row">${L.aiTools.map(([n, u]) => U.link(u, n, 'pill'))}</p><p class="checked">자동 경고는 일부 형식만 찾습니다. 경고가 없어도 직접 확인하세요.</p></div></div>`,
      mount: (root) => {
        const update = liveOutput(root, prompt);
        root.querySelector('[data-preset]').addEventListener('change', (e) => {
          const p = L.prompts.find((x) => x.id === e.target.value);
          ['role', 'context', 'task', 'rules', 'format'].forEach((k) => { root.querySelector(`[name=${k}]`).value = p[k]; });
          update();
        });
      } };
    },
    errors: () => ({ body: html`<p>AI의 답에서 틀린 문장을 찾는 연습입니다. 이 사례와 오류는 연습용으로 만든 것입니다.</p>${L.errors.map((e) => html`<form class="case" data-case="${e.id}"><h2>${e.title}</h2><p>${e.intro}</p><blockquote>${e.source}</blockquote>${e.lines.map((l, i) => html`<label class="option"><input type="checkbox" name="l${i}"><span>${l[0]}</span></label>`)}<button class="btn" type="submit">확인하기</button><p class="case-score" role="status"></p></form>`)}`,
      mount: (root) => root.querySelectorAll('.case').forEach((form) => form.addEventListener('submit', (ev) => { ev.preventDefault(); checkCase(form); })) }),
    check: () => ({ body: html`<p>AI 답변을 과제나 실습에 쓰기 전에 하나씩 확인하세요.</p><form class="checklist">${L.checklist.map(([name, text], i) => html`<label class="option"><input type="checkbox" name="c${i}"><span><strong>${name}</strong> ${text}</span></label>`)}</form><p class="count" role="status"></p>`,
      mount: (root) => {
        const form = root.querySelector('.checklist');
        const show = () => {
          const left = L.checklist.length - form.querySelectorAll(':checked').length;
          root.querySelector('.count').textContent = left ? `${left}개 항목이 남았습니다. 확인하지 못한 내용은 쓰지 않거나 "확인 필요"로 표시하세요.` : '모든 항목을 확인했습니다.';
        };
        form.addEventListener('change', show);
        show();
      } }),
    disclosure: () => ({ body: html`<p>과제에 AI를 사용했다면 과정을 밝힙니다. 형식은 과목의 기준을 먼저 따르세요.</p>
      <div class="two"><form class="builder"><label class="field"><span>사용한 도구</span><input name="tool" maxlength="100" placeholder="예: ChatGPT"></label><label class="field"><span>사용일</span><input type="date" name="date"></label>
      ${input('purpose', '사용 목적', '예: 개요를 잡고 검색어를 떠올리기 위해')}${input('part', '활용한 부분', '예: 서론의 문단 순서')}${input('check', '사실 확인 방법', '예: PubMed에서 논문 3편의 원문을 확인')}${input('edit', '직접 수정한 내용', '예: 사례와 결론을 직접 작성')}</form><div>${output('표기문')}</div></div>`,
      mount: (root) => liveOutput(root, disclosure) })
  };

  function checkCase(form) {
    const item = L.errors.find((e) => e.id === form.dataset.case);
    form.querySelectorAll('.explain').forEach((x) => x.remove());
    const marks = item.lines.map(([, wrong, why], i) => {
      const label = form.querySelectorAll('.option')[i];
      const ok = label.querySelector('input').checked === wrong;
      label.classList.toggle('right', ok);
      label.classList.toggle('wrong', !ok);
      label.insertAdjacentHTML('afterend', String(html`<p class="explain"><strong>${wrong ? '틀린 문장' : '맞는 문장'}${ok ? '' : ', 다시 보세요'}.</strong> ${why}</p>`));
      return ok;
    });
    form.querySelector('.case-score').textContent = `${marks.length}문장 중 ${marks.filter(Boolean).length}문장을 바르게 판단했습니다.`;
  }

  AIN.views.lab = (route) => {
    const key = route.arg || 'prompt';
    if (!Object.hasOwn(labs, key)) return AIN.views.missing();
    const lab = labs[key]();
    const tabs = html`<nav class="tabs" aria-label="실습 종류">${Object.entries(TABS).map(([k, t]) => html`<a href="#/lab/${k}" ${k === key ? html`aria-current="page"` : ''}>${t}</a>`)}</nav>`;
    return { title: TABS[key], body: U.page('실습실', '', html`${tabs}${U.privacyNotice()}${lab.body}`), mount: lab.mount };
  };
})();
