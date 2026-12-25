// 학습 기록. 이 브라우저 안에만 저장하며 서버로 보내지 않는다.
AIN.store = (function () {
  const KEY = 'aitube-nursing';
  const LISTS = ['done', 'saved', 'liked', 'later'];
  const empty = () => ({ done: [], saved: [], liked: [], later: [], history: {}, notes: {}, videoNotes: {}, quiz: {} });
  const isObject = (v) => v && typeof v === 'object' && !Array.isArray(v);

  const texts = (v) => (isObject(v) ? Object.fromEntries(Object.entries(v).filter(([, t]) => typeof t === 'string')) : {});
  const count = (n) => Number.isFinite(n) && n >= 0;
  const isVideo = (id) => id.startsWith('v-');

  // 저장된 값을 믿지 않고 형식에 맞는 것만 받아들인다.
  function clean(raw) {
    if (!isObject(raw)) return empty();
    const lists = Object.fromEntries(LISTS.map((k) =>
      [k, Array.isArray(raw[k]) ? raw[k].filter((x) => typeof x === 'string') : []]));
    // 이전 판에서는 영상도 saved에, 시청 표시는 watched에 담았다.
    const later = [...new Set([...lists.later, ...lists.saved.filter(isVideo)])];
    const saved = lists.saved.filter((id) => !isVideo(id));
    const seen = Array.isArray(raw.watched) ? raw.watched.filter((x) => typeof x === 'string').map((id) => [id, { at: 0, pos: 0 }]) : [];
    const history = isObject(raw.history) ? Object.entries(raw.history).filter(([, h]) => isObject(h) && count(h.at) && count(h.pos)) : [];
    const okQuiz = (q) => isObject(q) && Number.isInteger(q.best) && Number.isInteger(q.total)
      && q.total > 0 && q.best >= 0 && q.best <= q.total;
    const quiz = isObject(raw.quiz)
      ? Object.fromEntries(Object.entries(raw.quiz).filter(([, q]) => okQuiz(q))) : {};
    return Object.assign(empty(), lists, { later, saved, quiz, history: Object.fromEntries([...seen, ...history]), notes: texts(raw.notes), videoNotes: texts(raw.videoNotes) });
  }

  function create(storage) {
    let persistent = Boolean(storage);
    const read = () => {
      try { return clean(JSON.parse(storage.getItem(KEY))); } catch (e) {
        // 저장소가 막혔거나 값이 손상된 경우: 빈 기록으로 시작한다.
        return empty();
      }
    };
    let state = read();
    const save = (next) => {
      state = next;
      try { storage.setItem(KEY, JSON.stringify(state)); persistent = true; } catch (e) { persistent = false; }
      return persistent;
    };
    return {
      get: () => state,
      persistent: () => persistent,
      sync: () => { state = read(); }, // 다른 탭에서 바꾼 기록을 다시 읽는다
      has: (list, id) => state[list].includes(id),
      toggle(list, id) {
        const on = state[list].includes(id);
        save({ ...state, [list]: on ? state[list].filter((x) => x !== id) : [...state[list], id] });
        return !on;
      },
      setNote: (week, text) => save({ ...state, notes: { ...state.notes, [week]: text } }),
      setVideoNote: (id, text) => save({ ...state, videoNotes: { ...state.videoNotes, [id]: text } }),
      watch: (id, pos, at) => save({ ...state, history: { ...state.history, [id]: { at, pos: Math.floor(pos) } } }),
      recent: () => Object.keys(state.history).sort((a, b) => state.history[b].at - state.history[a].at),
      forget: () => save({ ...state, history: {} }),
      setQuiz(week, correct, total) {
        const old = state.quiz[week];
        const best = old && old.total === total ? Math.max(old.best, correct) : correct;
        return save({ ...state, quiz: { ...state.quiz, [week]: { best, total } } });
      },
      reset: () => save(empty())
    };
  }
  return { KEY, create };
})();
