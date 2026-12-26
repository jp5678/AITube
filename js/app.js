// 화면 전환과 공통 동작
(function () {
  const { route } = AIN.core;
  const THEME = 'aitube-theme';
  const storage = (() => { try { return window.localStorage; } catch (e) { return null; } })();
  AIN.state = AIN.store.create(storage);
  const main = document.getElementById('main');
  const menu = document.getElementById('menu');
  const menuButton = document.getElementById('menu-btn');
  const PARENT = { week: 'weeks', latest: 'news' };

  const narrow = window.matchMedia('(max-width: 820px)');
  let slim = false; // 넓은 화면에서 메뉴를 아이콘만 남기고 접었는지

  function fold(on) {
    document.body.classList.toggle('mini', on);
    if (!narrow.matches) menuButton.setAttribute('aria-expanded', String(!on));
  }
  function setMenu(open) {
    if (!narrow.matches) return;
    document.body.classList.toggle('menu-open', open);
    menu.classList.toggle('open', open);
    menuButton.setAttribute('aria-expanded', String(open));
  }
  function build(r) {
    const view = Object.hasOwn(AIN.views, r.name) ? AIN.views[r.name] : AIN.views.missing;
    try { return view(r); } catch (e) {
      console.error('화면을 만들지 못했습니다.', r, e);
      return { title: '오류', body: AIN.ui.page('화면을 열지 못했습니다', '새로고침해도 같으면 담당 교수자에게 알려 주세요.', '') };
    }
  }
  let typed = false; // 이 화면에서 글을 쓰거나 답을 골랐는지
  AIN.render = function () {
    typed = false;
    const r = route(location.hash);
    const view = build(r);
    AIN.player.stop();
    main.innerHTML = String(view.body);
    if (view.mount) view.mount(main);
    document.title = `${view.title} | ${AIN.data.site.name}`;
    const here = PARENT[r.name] || r.name;
    document.querySelectorAll('#menu a, #tabbar a').forEach((a) => {
      if (a.dataset.name === here) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    document.querySelector('#search input').value = r.name === 'search' ? r.query.q || '' : '';
    fold(slim || r.name === 'watch');
    setMenu(false);
    window.scrollTo(0, 0);
  };

  document.addEventListener('click', (e) => {
    const button = e.target.closest('[data-toggle]');
    if (button) {
      const { toggle: list, id } = button.dataset;
      const on = AIN.state.toggle(list, id);
      document.querySelectorAll(`[data-toggle="${list}"][data-id="${id}"]`).forEach((b) => {
        b.setAttribute('aria-pressed', String(on));
        b.querySelector('span').textContent = AIN.ui.LABELS[list][on ? 1 : 0];
      });
      if (!AIN.state.persistent()) AIN.ui.say('브라우저 설정 때문에 창을 닫으면 기록이 사라집니다.');
    } else if (!e.target.closest('#menu, #menu-btn')) setMenu(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menu.classList.contains('open')) { setMenu(false); menuButton.focus(); }
  });
  // 미리보기 그림을 불러오지 못하면 빈 칸으로 바꾼다.
  document.addEventListener('error', (e) => { if (e.target.matches && e.target.matches('.thumb img')) e.target.remove(); }, true);
  menuButton.addEventListener('click', () => {
    if (narrow.matches) { setMenu(!menu.classList.contains('open')); return; }
    slim = !document.body.classList.contains('mini');
    fold(slim);
  });
  narrow.addEventListener('change', () => { menu.classList.remove('open'); document.body.classList.remove('menu-open'); menuButton.setAttribute('aria-expanded', String(!narrow.matches && !document.body.classList.contains('mini'))); });
  document.getElementById('search').addEventListener('submit', (e) => {
    e.preventDefault();
    location.hash = `#/search?q=${encodeURIComponent(new FormData(e.target).get('q').trim())}`;
  });

  const themeButton = document.getElementById('theme-btn');
  function setTheme(dark) {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    const label = dark ? '밝은 화면으로 바꾸기' : '어두운 화면으로 바꾸기';
    themeButton.setAttribute('aria-label', label);
    themeButton.title = label;
    themeButton.querySelector('use').setAttribute('href', dark ? '#i-sun' : '#i-moon');
  }
  const savedTheme = (() => { try { return storage.getItem(THEME); } catch (e) { return null; } })();
  setTheme(savedTheme ? savedTheme === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches);
  themeButton.addEventListener('click', () => {
    const dark = document.documentElement.dataset.theme !== 'dark';
    setTheme(dark);
    try { storage.setItem(THEME, dark ? 'dark' : 'light'); } catch (e) { console.warn('화면 설정을 저장하지 못했습니다.', e); }
  });
  // 탭을 여러 개 열어도 서로의 기록을 지우지 않게 한다.
  window.addEventListener('storage', (e) => { if (e.key === AIN.store.KEY || e.key === null) AIN.state.sync(); });
  // 화면을 옮기거나 다른 창에서 돌아왔을 때, 그리고 잠시마다 새로 올라온 사이트가 있는지 본다.
  const CHECK_EVERY = 60000;
  const fresh = AIN.fresh.create({
    mine: AIN.fresh.version([...document.scripts].map((s) => s.src).join(' ')),
    read: async () => {
      const res = await fetch('./', { cache: 'no-store', signal: AbortSignal.timeout(10000) });
      if (!res.ok) throw new Error(`응답 ${res.status}`);
      return res.text();
    },
    reload: () => location.reload(),
    busy: () => typed || route(location.hash).name === 'watch',
    clock: () => Date.now()
  });
  document.addEventListener('input', () => { typed = true; });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) fresh.check(); });
  setInterval(() => { if (!document.hidden) fresh.check(); }, CHECK_EVERY);
  window.addEventListener('hashchange', () => { AIN.render(); main.querySelector('h1').focus({ preventScroll: true }); fresh.check(); });
  AIN.render();
})();
