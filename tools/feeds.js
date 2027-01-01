// YouTube 채널 목록을 읽어 공통 모양으로 바꾼다.
const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const AI = /(^|[^A-Za-z])(AI|A\.I\.|AGI|LLM|ChatGPT)(?![A-Za-z])|artificial intelligence|superintelligence|인공지능|챗GPT|초지능/i;

const decode = (s) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&(#x?[\da-f]+|\w+);/gi, (all, k) => {
    if (k[0] !== '#') return NAMED[k.toLowerCase()] ?? all;
    const n = k[1].toLowerCase() === 'x' ? parseInt(k.slice(2), 16) : Number(k.slice(1));
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
  }).replace(/\s+/g, ' ').trim();
// 매체가 제목에 넣은 꾸밈 코드(글자색, 굵기 등)만 지운다. "<AI 시대>"처럼 글자로 쓴 꺾쇠는 남긴다.
const STYLE = 'font|span|b|strong|i|em|u|s|br|sub|sup|small|big|mark|p|a';
const OPEN = new RegExp(`<(?:${STYLE})(?:\\s+[a-z-]+\\s*=[^>]*|\\s*/?)>`, 'gi');
const CLOSE = new RegExp(`</(?:${STYLE})\\s*>`, 'gi');
const plainTitle = (s) => s.replace(/<\/font\s*>|<br\s*\/?>/gi, ' ').replace(OPEN, '').replace(CLOSE, '').replace(/\s+/g, ' ').trim();
const tag = (xml, name) => { const m = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`).exec(xml); return m ? decode(m[1]) : ''; };
const blocks = (xml, name) => xml.match(new RegExp(`<${name}[\\s>][\\s\\S]*?</${name}>`, 'g')) || [];

const seoul = (time) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(time);
const day = (text) => { const t = Date.parse(text); return Number.isNaN(t) ? '' : seoul(t); };
const parseYoutube = (xml, source) => blocks(xml, 'entry').map((x) => {
  const yt = tag(x, 'yt:videoId');
  return { id: `y-${yt}`, kind: 'video', region: source.region, date: day(tag(x, 'published')), org: source.name, title: plainTitle(tag(x, 'title')), url: `https://www.youtube.com/watch?v=${yt}`, yt };
}).filter((x) => /^[\w-]{11}$/.test(x.yt) && x.date && x.title);

// need: all 모두, ai 제목에 AI가 있는 것
const pick = (items, need) => items.filter((x) => need === 'all' || AI.test(x.title));

const serialize = (data) => `// 자동으로 만들어지는 파일입니다. 직접 고치지 마세요. (만드는 법: README.md)\nAIN.data.latest = ${JSON.stringify(data, null, 1).replace(/</g, '\\u003c').replace(/[\u2028\u2029]/g, (c) => `\\u${c.charCodeAt(0).toString(16)}`)};\n`;
module.exports = { parseYoutube, pick, serialize, seoul, plainTitle };
