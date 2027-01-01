// 화면과 무관한 순수 함수 모음
window.AIN = window.AIN || {};
AIN.core = (function () {
  const MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const escape = (s) => String(s).replace(/[&<>"']/g, (c) => MAP[c]);

  function Safe(text) { this.text = text; }
  Safe.prototype.toString = function () { return this.text; };
  const part = (v) => {
    if (v === null || v === undefined || v === false) return '';
    if (v instanceof Safe) return v.text;
    if (Array.isArray(v)) return v.map(part).join('');
    return escape(v);
  };
  // html`...` 안에 넣은 값은 자동으로 안전한 글자로 바뀐다.
  const html = (strings, ...values) => new Safe(strings.reduce((out, s, i) => out + part(values[i - 1]) + s));

  const norm = (s) => String(s === undefined || s === null ? '' : s).normalize('NFC').toLowerCase();
  function search(items, query, fields) {
    const words = norm(query).split(/\s+/).filter(Boolean);
    return items.filter((item) => {
      const text = fields.map((f) => norm(item[f])).join(' ');
      return words.every((w) => text.includes(w));
    });
  }
  const filter = (items, conditions) => items.filter((item) =>
    Object.entries(conditions).every(([k, v]) => !v || item[k] === v));
  const newest = (items) => [...items].sort((a, b) => (b.date || b.added || '').localeCompare(a.date || a.added || ''));

  function grade(questions, answers) {
    const results = questions.map((q, i) => answers[i] === q[2]);
    return { correct: results.filter(Boolean).length, total: questions.length, results };
  }

  const decode = (s) => { try { return decodeURIComponent(s); } catch (e) { return s; } };
  function route(hash) {
    const [path, qs] = String(hash || '').replace(/^#\/?/, '').split('?');
    const [name, arg] = path.split('/');
    const query = Object.fromEntries(new URLSearchParams(qs || ''));
    return { name: name || 'home', arg: decode(arg || ''), query };
  }

  function prompt(f) {
    const lines = [
      f.role && `당신은 ${f.role}입니다.`,
      f.context && `[상황] ${f.context}`,
      f.task && `[요청] ${f.task}`,
      f.rules && `[지켜야 할 조건] ${f.rules}`,
      f.format && `[출력 형식] ${f.format}`,
      '확실하지 않은 내용은 추측하지 말고 "확인 필요"라고 표시해 주세요.'
    ];
    return lines.filter(Boolean).join('\n\n');
  }
  function disclosure(f) {
    const v = (key, label) => (f[key] && String(f[key]).trim()) || `[${label}]`;
    return `이 과제를 작성하면서 생성형 AI인 ${v('tool', '도구 이름')}을(를) 사용했습니다(사용일: ${v('date', '날짜')}).\n`
      + `- 사용 목적: ${v('purpose', '사용 목적')}\n- 활용한 부분: ${v('part', '활용한 부분')}\n`
      + `- 사실 확인 방법: ${v('check', '확인 방법')}\n- 직접 수정한 내용: ${v('edit', '수정한 내용')}\n`
      + '최종 내용은 직접 검토했으며, 그 책임은 작성자인 저에게 있습니다.';
  }

  const PRIVATE = [
    ['주민등록번호', /\b\d{6}\s?-\s?[1-8]\d{6}\b/],
    ['전화번호', /\b01[016789][-\s]?\d{3,4}[-\s]?\d{4}\b/],
    ['이메일', /[\w.+-]+@[\w-]+\.[\w.]+/],
    ['환자 이름', /(환자\s?명|성명|이름)\s?[:은는]\s?[가-힣]{2,4}/],
    ['등록번호', /(등록|차트|병록)\s?번호\s?[:은는]?\s?\d{4,}/]
  ];
  const privacy = (text) => PRIVATE.filter(([, re]) => re.test(text || '')).map(([name]) => name);

  function duration(sec) {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = String(sec % 60).padStart(2, '0');
    return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
  }
  function compact(n) {
    const short = (x) => String(x < 10 ? Math.floor(x * 10) / 10 : Math.floor(x));
    if (n >= 1e8) return `${short(n / 1e8)}억`;
    return n >= 1e4 ? `${short(n / 1e4)}만` : n.toLocaleString('ko-KR');
  }
  function ago(date, now) {
    const days = Math.floor(((now || new Date()) - new Date(`${date}T00:00:00`)) / 864e5);
    if (days < 1) return '오늘';
    if (days < 7) return `${days}일 전`;
    if (days < 30) return `${Math.floor(days / 7)}주 전`;
    return days < 365 ? `${Math.floor(days / 30)}개월 전` : `${Math.floor(days / 365)}년 전`;
  }
  // 메모의 [12:34]를 그 장면으로 가는 단추로 바꾼다.
  const stamps = (text) => new Safe(escape(text).replace(/\[(?:(\d{1,2}):)?(\d{1,2}):(\d{2})\]/g, (all, h, m, s) =>
    `<button type="button" class="stamp-btn" data-seek="${Number(h || 0) * 3600 + Number(m) * 60 + Number(s)}">${all.slice(1, -1)}</button>`));

  const length = (sec) => (!sec ? '' : sec <= 300 ? 'short' : sec <= 1200 ? 'mid' : 'long');
  function order(videos, by) {
    if (by === 'views') return [...videos].sort((a, b) => b.views - a.views);
    const size = (v) => v.sec || Number.MAX_SAFE_INTEGER; // 길이를 모르면 맨 뒤
    return by === 'short' ? [...videos].sort((a, b) => size(a) - size(b)) : newest(videos);
  }
  // 내려받을 문서의 내용. js/docx.js가 문서 파일로 바꾼다.
  const written = (text) => Boolean(text && text.trim());
  function noteBlocks(state, weeks, videos) {
    const ofVideos = videos.filter((v) => written(state.videoNotes[v.id]));
    const ofWeeks = weeks.filter((w) => written(state.notes[w.n]));
    const title = (text) => ({ style: 'Heading1', text });
    return [
      ...(ofVideos.length ? [title('영상 노트')] : []),
      ...ofVideos.flatMap((v) => [{ style: 'Heading2', text: v.title }, { text: `${v.channel}\nhttps://www.youtube.com/watch?v=${v.yt}` }, { text: state.videoNotes[v.id] }]),
      ...(ofWeeks.length ? [title('주차 메모')] : []),
      ...ofWeeks.flatMap((w) => [{ style: 'Heading2', text: `${w.n}주 ${w.title}` }, { text: state.notes[w.n] }])
    ];
  }
  const noteReport = (state, weeks, videos) => [{ style: 'Title', text: '나의 학습노트' }, ...noteBlocks(state, weeks, videos)];
  function report(state, weeks, videos) {
    const row = (w) => { const q = state.quiz[w.n]; return [`${w.n}주`, w.title, state.done.includes(String(w.n)) ? '완료' : '진행 전', q ? `${q.best}/${q.total}` : '없음']; };
    return [{ style: 'Title', text: '나의 학습 기록' }, { widths: [1, 5, 1.4, 1.8], rows: [['주차', '주제', '학습', '퀴즈 최고 점수'], ...weeks.map(row)] }, ...noteBlocks(state, weeks, videos)];
  }
  return { escape, html, search, filter, newest, grade, route, prompt, disclosure, privacy, duration, report, noteReport, compact, ago, stamps, length, order };
})();
