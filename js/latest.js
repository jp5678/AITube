// 새 영상 모으기: 웹 화면(js/views-news.js)과 수집 프로그램(tools/update.js)이 함께 쓴다.
AIN.latest = (function () {
  const KEEP_DAYS = 90;
  const KEEP = 45; // 남길 영상 수. 일요일에 로드맵의 새 영상을 고를 수 있게 일주일 치가 넘도록 둔다
  const KEEP_ORG = 12; // 한 채널이 목록을 채우지 않도록 채널별로 남길 영상 수
  const DAY = 86400000;

  function merge(old, add, today) {
    const end = Date.parse(today);
    const fresh = (x) => { const age = (end - Date.parse(x.date)) / DAY; return x.kind === 'video' && age >= -1 && age <= KEEP_DAYS; };
    const all = [...new Map([...old, ...add].map((x) => [x.id, x])).values()].filter(fresh).sort((a, b) => b.date.localeCompare(a.date));
    return all.filter((x) => all.filter((y) => y.org === x.org).indexOf(x) < KEEP_ORG).slice(0, KEEP);
  }
  return { merge };
})();
