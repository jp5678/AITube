// 새 자료 모으기: 웹 화면(js/views-news.js)과 수집 프로그램(tools/update.js)이 함께 쓴다.
AIN.latest = (function () {
  const API = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/';
  const AI = '("artificial intelligence"[Title] OR ChatGPT[Title] OR "large language model*"[Title] OR "generative AI"[Title])';
  const JOURNALS = ['Nature', 'Science', 'Nat Med', 'JAMA', 'NEJM AI', 'Lancet Digit Health', 'NPJ Digit Med'].map((j) => `"${j}"[Journal]`).join(' OR ');
  const TERM = `${AI} AND (nurs*[Title] OR ${JOURNALS})`;
  const KEEP_DAYS = 90;
  const KEEP = { news: 80, video: 30, paper: 20 }; // 종류별로 남길 개수
  const KEEP_ORG = 12; // 한 매체가 목록을 채우지 않도록 매체별로 남길 뉴스와 영상 수
  const DAY = 86400000;

  const searchUrl = () => `${API}esearch.fcgi?db=pubmed&retmode=json&retmax=30&datetype=edat&reldate=60&tool=aitube&term=${encodeURIComponent(TERM)}`;
  const summaryUrl = (ids) => `${API}esummary.fcgi?db=pubmed&retmode=json&tool=aitube&id=${ids.join(',')}`;

  function paper(x) {
    const added = (x.history || []).find((h) => h.pubstatus === 'entrez');
    const doi = (x.articleids || []).find((a) => a.idtype === 'doi');
    if (!/^\d+$/.test(x.uid) || !x.title || !added) return null;
    return { id: `p-${x.uid}`, kind: 'paper', region: 'int', date: added.date.slice(0, 10).replace(/\//g, '-'), org: x.source || 'PubMed',
      title: x.title.replace(/<[^>]+>/g, '').replace(/\.$/, ''), url: `https://pubmed.ncbi.nlm.nih.gov/${x.uid}/`, ...(doi ? { doi: doi.value } : {}) };
  }
  const papers = (json) => { const r = (json && json.result) || {}; return (r.uids || []).map((id) => paper(r[id])).filter(Boolean); };

  async function fetchPapers(get) {
    const read = async (url) => {
      const res = await get(url);
      if (!res.ok) throw new Error(`PubMed 응답 오류 ${res.status}`);
      return res.json();
    };
    const found = await read(searchUrl());
    const ids = ((found.esearchresult || {}).idlist || []).filter((id) => /^\d+$/.test(id));
    return ids.length ? papers(await read(summaryUrl(ids))) : [];
  }

  function merge(old, add, today) {
    const end = Date.parse(today);
    const fresh = (x) => { const age = (end - Date.parse(x.date)) / DAY; return age >= -1 && age <= KEEP_DAYS; };
    const all = [...new Map([...old, ...add].map((x) => [x.id, x])).values()].filter(fresh).sort((a, b) => b.date.localeCompare(a.date));
    const rank = (list, x, key) => list.filter((y) => y.kind === x.kind && (!key || y[key] === x[key])).indexOf(x);
    const spread = all.filter((x) => x.kind === 'paper' || rank(all, x, 'org') < KEEP_ORG);
    return spread.filter((x) => rank(spread, x) < KEEP[x.kind]);
  }
  return { fetchPapers, papers, merge };
})();
