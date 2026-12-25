// RSS와 YouTube 채널 목록을 읽어 공통 모양으로 바꾼다.
const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const AI = /(^|[^A-Za-z])(AI|A\.I\.|AGI|LLM|ChatGPT)(?![A-Za-z])|artificial intelligence|superintelligence|인공지능|챗GPT|초지능/i;

const decode = (s) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&(#x?[\da-f]+|\w+);/gi, (all, k) => {
    if (k[0] !== '#') return NAMED[k.toLowerCase()] ?? all;
    const n = k[1].toLowerCase() === 'x' ? parseInt(k.slice(2), 16) : Number(k.slice(1));
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
  }).replace(/\s+/g, ' ').trim();
const tag = (xml, name) => { const m = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`).exec(xml); return m ? decode(m[1]) : ''; };
const blocks = (xml, name) => xml.match(new RegExp(`<${name}[\\s>][\\s\\S]*?</${name}>`, 'g')) || [];

const seoul = (time) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(time);
function day(text) {
  if (/^\d{4}-\d{2}-\d{2} /.test(text)) return text.slice(0, 10); // 국내 매체는 한국 시간으로 적는다
  const t = Date.parse(text);
  return Number.isNaN(t) ? '' : seoul(t);
}
const parseRss = (xml, source) => blocks(xml, 'item').map((x) => {
  const url = tag(x, 'link');
  return { id: url, kind: 'news', region: source.region, date: day(tag(x, 'pubDate')), org: source.name, title: tag(x, 'title'), url };
}).filter((x) => /^https:\/\/[^\s"'<>]+$/.test(x.url) && x.date && x.title);

const parseYoutube = (xml, source) => blocks(xml, 'entry').map((x) => {
  const yt = tag(x, 'yt:videoId');
  return { id: `y-${yt}`, kind: 'video', region: source.region, date: day(tag(x, 'published')), org: source.name, title: tag(x, 'title'), url: `https://www.youtube.com/watch?v=${yt}`, yt };
}).filter((x) => /^[\w-]{11}$/.test(x.yt) && x.date && x.title);

// need: all 모두, ai 제목에 AI가 있는 것
const pick = (items, need) => items.filter((x) => need === 'all' || AI.test(x.title));

const serialize = (data) => `// 자동으로 만들어지는 파일입니다. 직접 고치지 마세요. (만드는 법: README.md)\nAIN.data.latest = ${JSON.stringify(data, null, 1).replace(/</g, '\\u003c').replace(/[\u2028\u2029]/g, (c) => `\\u${c.charCodeAt(0).toString(16)}`)};\n`;
module.exports = { parseRss, parseYoutube, pick, serialize, seoul };
