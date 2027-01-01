// 영상 등록: 웹 화면(js/views-register.js)과 자동 등록 프로그램(tools/register.js)이 함께 쓴다.
AIN.register = (function () {
  const TITLE = { add: '[영상 등록]', remove: '[영상 빼기]', hide: '[동향 빼기]', show: '[동향 되돌리기]' };
  const LIMIT = { title: 100, channel: 60, summary: 200, ask: 150 };
  const LEVELS = ['입문', '중급', '심화'];
  const MAX_SEC = 12 * 3600;
  const FENCE = /^```json[ \t]*\r?\n([\s\S]*?)^```[ \t]*\r?$/m;

  // [주차, 주제, 낱말, 흔한 말인지]. 제목에 낱말이 많이 맞는 줄을 고르고, 같으면 위에 있는 줄을 고른다.
  // 흔한 말로 된 줄은 다른 줄이 하나도 맞지 않을 때만 쓴다.
  const RULES = [
    [12, 'hacking', ['해킹', '해커', '랜섬웨어', '피싱', '스미싱', '악성코드', '사이버 공격', '사이버공격', '사이버 보안', '사이버보안', '프롬프트 인젝션', '제로클릭', 'hack', 'hacks', 'hacked', 'hacker*', 'hacking', 'phishing', 'ransomware', 'malware', 'cyber*', 'prompt injection']],
    [12, 'privacy', ['개인정보', '사생활', '내 정보', '프라이버시', '유출', '노출', '의료데이터', '민감정보', '안전하게 쓰는', 'privacy', 'data protection']],
    [14, 'policy', ['기본법', '법안', '규제', '정책', '거버넌스', '워터마크', '파업', '시행', '법률', '가이드라인', 'regulat*', 'policy', 'governance', 'ai act']],
    [10, 'ethics', ['저작권', '저작물', '창작물', '폰트', '글꼴', '초상권', 'copyright']],
    [10, 'learning', ['카드뉴스', '캔바', '미리캔버스', '이미지 생성', '이미지 만들', '포스터', '나노바나나', '미드저니', 'canva', 'midjourney']],
    [2, 'evidence', ['가짜 뉴스', '가짜뉴스', '허위', '가짜 의사', '가짜 정보', '팩트체크', '미디어 리터러시', '건강정보', '건강 정보', '신뢰', 'fake news', 'misinformation', 'fact check']],
    [2, 'ethics', ['딥페이크', '딥보이스', 'deepfake']],
    [5, 'evidence', ['환각', '할루시네이션', '거짓말', '분별', '검증', 'hallucinat*']],
    [8, 'evidence', ['의료상담', '건강 상담', '건강상담', '병원 대신', '맹신', '믿어도', '챗봇 상담', '자가진단']],
    [11, 'future', ['agi', 'asi', '초지능', '범용인공지능', '특이점', '멸망', '인류', '경고', '힌턴', '2027', '일자리', '통제', '정렬', 'superintelligen*', 'doom*', 'danger*', 'risk*', 'warning*', 'ai safety', 'singularity', 'extinction', 'alignment', 'humanity']],
    [13, 'ethics', ['윤리', '편향', '차별', '불평등', '책임', '공정', 'bias', 'biased', 'ethic*', 'fairness', 'responsible']],
    [4, 'learning', ['프롬프트', '질문하는 법', '질문 잘', '질문법', 'prompt*']],
    [7, 'evidence', ['kosis', '통계', '검색', '퍼플렉시티', 'perplexity', 'riss', '학술정보', '논문 찾', '도서관']],
    [7, 'learning', ['출처', '인용', '표절', '참고문헌', 'citation', 'plagiarism']],
    [9, 'learning', ['글쓰기', '발표', 'ppt*', '파워포인트', '프레젠테이션', '레포트', '리포트', '과제', '보고서', '감마', 'writing', 'presentation', 'essay']],
    [6, 'learning', ['공부', '학습법', '노트북lm', 'notebook', '필기', '암기', '시험', 'study']],
    [3, 'basics', ['llm*', '언어 모델', '언어모델', '작동 원리', '원리', '딥러닝', '머신러닝', '신경망', '트랜스포머', '생성형 ai란', 'language model*', 'neural', 'language works', 'transformer*', 'how ai works']],
    [15, 'practice', ['간호', '임상', '병원', '병동', '환자', '의료', '의사', '수술', '진료', '돌봄', '로봇', 'nurs*', 'midwi*', 'hospital', 'clinic*', 'health*', 'patient*', 'medical'], true],
    [1, 'basics', ['리터러시', '디지털 시민', '디지털 역량', 'ai 역량', 'ai 시대', 'literacy', 'fluency', 'digital skill*'], true]
  ];
  const TOPIC_WEEK = { basics: 1, learning: 6, evidence: 7, practice: 15, privacy: 12, hacking: 12, ethics: 13, policy: 14, future: 11 }; // 제목으로 모를 때 주제마다 넣을 주차
  const ASK = {
    basics: '이 영상에서 새로 알게 된 것을 친구에게 한 문장으로 설명한다면 무엇이라고 하겠습니까?',
    learning: '영상에서 알려 준 방법 가운데 이번 주 과제에 바로 써 볼 것은 무엇인가요?',
    evidence: '영상의 주장 하나를 골라, 사실인지 확인하려면 어떤 자료를 찾아보겠습니까?',
    practice: '이 기술이 환자와 간호사에게 주는 도움과 걱정되는 점은 각각 무엇인가요?',
    privacy: '영상 속 상황에서 내 정보나 환자의 정보를 지키려면 무엇을 먼저 해야 할까요?',
    hacking: '영상 속 공격을 막으려면 나와 병원은 각각 무엇을 미리 해 두어야 할까요?',
    ethics: '영상 속 문제에서 책임은 누구에게 있으며, 나라면 어떻게 행동하겠습니까?',
    policy: '이 법이나 정책이 간호대학생인 나에게 어떤 영향을 줄까요?',
    future: '영상의 예측 가운데 근거가 충분한 것과 부족한 것을 하나씩 고른다면 무엇인가요?'
  };

  // 유튜브 주소에서 영상 번호 11자를 꺼낸다. 유튜브 주소가 아니면 빈 글자를 돌려준다.
  function videoId(text) {
    const m = /^(?:https?:\/\/)?(?:(?:www\.|m\.|music\.)?youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#\s]*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([\w-]{11})(?![\w-])/i.exec(String(text || '').trim());
    return m ? m[1] : '';
  }
  // 영어 낱말은 따로 떨어진 낱말로 찾는다(canva가 canvas에 맞지 않게). 끝에 *가 있으면 뒤에 글자가 더 있어도 된다(nurs* = nurse, nursing).
  const found = (text, word) => (/^[a-z0-9 ]+\*?$/.test(word)
    ? new RegExp(`(^|[^a-z0-9])${word.replace('*', '')}${word.endsWith('*') ? '' : '([^a-z0-9]|$)'}`).test(text) : text.includes(word));
  // 분류를 헷갈리게 하는 말: 해커톤과 해커스(어학원), 시험 운영, 방송 이름(더 프롬프트+), 제목에 붙은 방송 날짜(2027.01.01)
  const NOISE = /해커(톤|스)|시험 ?(운영|가동|생산|운행)|더 프롬프트|20\d\d\s*[.년/-]\s*\d{1,2}(\s*[.월/-]\s*\d{1,2}일?)?\.?/g;
  function classify(title) {
    const text = String(title || '').normalize('NFC').toLowerCase().replace(NOISE, ' ');
    const scores = RULES.map(([week, topic, words, common]) => ({ week, topic, common, hits: words.filter((w) => found(text, w)).length }));
    const top = (list) => list.reduce((a, b) => (b.hits > a.hits ? b : a));
    const special = top(scores.filter((x) => !x.common));
    const best = special.hits ? special : top(scores.filter((x) => x.common));
    const sure = best.hits > 0;
    return { sure, week: sure ? best.week : 0, topic: sure ? best.topic : 'basics', level: '입문', lang: /[가-힣]/.test(text) ? 'ko' : 'en' };
  }

  // 주차를 정하지 않은 영상이 들어갈 주차. 제목의 분류가 영상의 주제와 맞으면 그 주차, 아니면 주제의 주차에 넣는다.
  function weekOf(v) {
    if (v.week) return v.week;
    const guess = classify(v.title);
    return guess.sure && guess.topic === v.topic ? guess.week : TOPIC_WEEK[v.topic];
  }

  const line = (v, max) => String(v === undefined || v === null ? '' : v).replace(/[\u0000-\u001f\u007f\s]+/g, ' ').trim().slice(0, max);
  const whole = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
  // 화면과 GitHub에서 온 값을 믿지 않고 형식에 맞는 것만 받아들인다.
  function clean(raw, data) {
    const r = raw && typeof raw === 'object' ? raw : {};
    const topic = Object.hasOwn(data.site.topics, String(r.topic)) ? r.topic : '';
    const item = {
      yt: /^[\w-]{11}$/.test(r.yt) ? r.yt : '', title: line(r.title, LIMIT.title), channel: line(r.channel, LIMIT.channel), sec: r.sec, topic, week: r.week,
      level: r.level, lang: r.lang, summary: line(r.summary, LIMIT.summary), ask: line(r.ask, LIMIT.ask) || ASK[topic] || ''
    };
    const errors = [
      !item.yt && '유튜브 주소가 올바르지 않습니다.', !item.title && '제목이 비어 있습니다.', !item.channel && '채널 이름이 비어 있습니다.',
      !whole(item.sec, 1, MAX_SEC) && '영상 길이를 알 수 없습니다.', !topic && '주제를 골라 주세요.', !whole(item.week, 0, data.weeks.length) && '주차가 올바르지 않습니다.',
      !LEVELS.includes(item.level) && '수준이 올바르지 않습니다.', !['ko', 'en'].includes(item.lang) && '언어가 올바르지 않습니다.'
    ].filter(Boolean);
    return { item: { ...item, summary: item.summary || `${item.channel} 채널의 영상입니다. 교수님이 추천했습니다.` }, errors };
  }

  // 최신 동향에서 뺄 영상의 번호(y-). 예전에 뺀 논문(p-)과 뉴스(기사 주소)의 번호도 읽는다.
  const FEED_ID = /^(y-[\w-]{11}|p-\d{1,12}|https?:\/\/\S{1,500})$/;
  function cleanFeed(raw) {
    const r = raw && typeof raw === 'object' ? raw : {};
    const item = { id: typeof r.id === 'string' && FEED_ID.test(r.id) ? r.id : '', title: line(r.title, LIMIT.title) };
    return { item, errors: [!item.id && '영상의 번호가 올바르지 않습니다.', !item.title && '제목이 비어 있습니다.'].filter(Boolean) };
  }

  // 이미 골라 두었거나 등록한 영상. 자동으로 모은 영상은 추천 영상으로 등록할 수 있으므로 찾지 않는다.
  const taken = (videos, yt) => videos.find((v) => !v.auto && v.yt === yt);

  const issueTitle = (action, title) => `${TITLE[action]} ${title}`;
  function issueUrl(repo, action, item) {
    const body = `아래 내용을 고치지 말고 그대로 등록해 주세요. 몇 분 뒤 사이트에 반영됩니다.\n\n\`\`\`json\n${JSON.stringify(item, null, 1)}\n\`\`\`\n`;
    return `https://github.com/${repo}/issues/new?${new URLSearchParams({ title: issueTitle(action, item.title), body })}`;
  }
  function readIssue(title, body) {
    const action = Object.keys(TITLE).find((k) => String(title).startsWith(TITLE[k]));
    const m = FENCE.exec(String(body || ''));
    if (!action || !m) return null;
    try { return { action, item: JSON.parse(m[1]) }; } catch (e) { return null; } // 내용이 손상된 요청은 받지 않는다
  }

  const videoOf = (x) => ({ views: 0, date: '', by: '', sub: '', base: '', ...x, id: `v-yt-${x.yt}`, pick: true, checked: x.added });
  // 매주 일요일에 자동으로 모은 영상(data/weekly.js). 교수자가 뺐거나 직접 등록한 영상은 여기에서 뺀다.
  const freshOf = (x) => ({ views: 0, by: '', sub: '', base: '', ...x, id: `v-wk-${x.yt}`, auto: true, checked: x.added, ask: ASK[x.topic] || '', summary: `${x.channel} 채널에서 자동으로 모은 영상입니다. 교수님이 아직 검토하지 않았습니다.` });
  // 교수자가 뺀 영상을 없애고, 등록한 영상과 새로 모은 영상을 더하고, 주차에 없는 영상을 알맞은 주차의 "더 볼 영상"(more)에 나누어 넣은 새 자료를 만든다.
  function apply(data) {
    const dropped = data.dropped || [];
    const gone = new Set(dropped.map((x) => x.id));
    const kept = data.videos.filter((v) => !gone.has(v.id));
    const known = new Set(kept.map((v) => v.yt)); // 뺀 영상도 링크로 다시 등록하면 추천 영상으로 나온다
    const added = (data.added || []).filter((x) => !known.has(x.yt)).map(videoOf);
    const skip = new Set([...known, ...added.map((v) => v.yt), ...dropped.map((x) => x.yt)]);
    const auto = ((data.weekly || {}).items || []).filter((x) => !skip.has(x.yt)).map(freshOf);
    const videos = [...added, ...kept, ...auto];
    const weeks = data.weeks.map((w) => ({ ...w, videos: [...w.videos.filter((id) => !gone.has(id)), ...added.filter((v) => v.week === w.n).map((v) => v.id)], fresh: auto.filter((v) => v.week === w.n).map((v) => v.id) }));
    const placed = new Set(weeks.flatMap((w) => [...w.videos, ...w.fresh]));
    const rest = videos.filter((v) => !placed.has(v.id)).map((v) => ({ id: v.id, n: weekOf(v) }));
    const here = new Set([...videos, ...dropped].map((v) => v.id));
    const { items = [], past: old = [] } = data.weekly || {};
    const past = [...items, ...old].map((x) => ({ id: `v-wk-${x.yt}`, yt: x.yt, title: x.title, channel: x.channel })).filter((x) => !here.has(x.id));
    return { dropped, past, videos, weeks: weeks.map((w) => ({ ...w, more: rest.filter((x) => x.n === w.n).map((x) => x.id) })) };
  }
  return { TITLE, LIMIT, LEVELS, ASK, videoId, classify, weekOf, clean, cleanFeed, taken, issueTitle, issueUrl, readIssue, apply };
})();
if (AIN.data && AIN.data.videos && AIN.data.weeks) Object.assign(AIN.data, AIN.register.apply(AIN.data));
