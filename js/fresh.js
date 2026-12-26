// 열어 둔 화면을 최신으로 유지한다. 영상을 빼거나 등록해 사이트가 새로 올라오면 화면을 한 번 다시 연다.
AIN.fresh = (function () {
  const EVERY = 15000; // 다시 물어보기까지의 최소 시간
  // 배포할 때 index.html의 파일 주소에 붙는 판 번호(.github/workflows/update.yml). 내 컴퓨터에서는 없다.
  const version = (text) => (/\.js\?v=(\d+)/.exec(text) || [])[1] || '';

  // mine 지금 화면의 판 번호, read 서버의 index.html 읽기, busy 영상을 보거나 글을 쓰는 중인지
  function create({ mine, read, reload, busy, clock }) {
    let last = -Infinity;
    async function check() {
      if (!mine || busy() || clock() - last < EVERY) return;
      last = clock();
      try {
        const now = version(await read());
        if (now && now !== mine && !busy()) reload();
      } catch (e) { console.warn('새 판이 있는지 확인하지 못했습니다.', e); }
    }
    return { check };
  }
  return { create, version };
})();
