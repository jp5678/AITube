// YouTube 재생기와 메시지로 통신한다. (현재 시간, 이동, 한국어 자막, 끝남 알림)
AIN.player = (function () {
  const ORIGIN = 'https://www.youtube-nocookie.com';
  const ENDED = 0;
  const PLAYING = 1;
  const HELLO_LIMIT = 40;
  let now = null; // { frame, time, onTime, onEnd, onPlay, ended, hello }

  const send = (data) => {
    if (now && now.frame.contentWindow) now.frame.contentWindow.postMessage(JSON.stringify({ id: 1, channel: 'widget', ...data }), ORIGIN);
  };
  const command = (func, ...args) => send({ event: 'command', func, args });

  function receive(e) {
    if (!now || e.origin !== ORIGIN || e.source !== now.frame.contentWindow) return;
    let data;
    try { data = JSON.parse(e.data); } catch (err) { return; } // 재생기와 관계없는 메시지
    clearInterval(now.hello);
    const info = (data && data.info) || {};
    if (Number.isFinite(info.currentTime)) {
      now.time = info.currentTime;
      if (now.time > 0) now.onTime(now.time);
    }
    if (info.playerState === PLAYING) { now.ended = false; now.onPlay(); }
    if (info.playerState === ENDED && !now.ended && now.time > 0) { now.ended = true; now.onEnd(); }
  }

  function mount(frame, handlers) {
    stop();
    const none = () => {};
    now = { frame, time: null, ended: false, onTime: none, onEnd: none, onPlay: none, ...handlers };
    let tries = 0;
    now.hello = setInterval(() => {
      tries += 1;
      if (tries > HELLO_LIMIT) clearInterval(now.hello);
      else send({ event: 'listening' });
    }, 250);
  }
  function stop() {
    if (now) clearInterval(now.hello);
    now = null;
  }
  function seek(sec) {
    if (!now || now.time === null) return false;
    command('seekTo', sec, true);
    command('playVideo');
    return true;
  }
  // 한국어 자막이 있으면 그것을, 없으면 원래 자막을 한국어로 자동 번역해 보여 준다.
  function korean(base) {
    if (!now || now.time === null) return false;
    const track = base ? { languageCode: base, translationLanguage: { languageCode: 'ko', languageName: '한국어' } } : { languageCode: 'ko' };
    command('loadModule', 'captions');
    setTimeout(() => command('setOption', 'captions', 'track', track), 400);
    return true;
  }
  window.addEventListener('message', receive);
  return { mount, stop, seek, korean, time: () => (now ? now.time : null) };
})();
