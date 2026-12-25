// 새 자료를 가져올 곳. 채널을 더하려면 channel 줄을 하나 복사해 고친다.
// need: all 모두(AI 전문 매체), ai 제목에 AI가 있는 것
const rss = (name, region, need, url) => ({ type: 'rss', name, region, need, url });
const channel = (name, region, need, id) => ({ type: 'youtube', name, region, need, url: `https://www.youtube.com/feeds/videos.xml?channel_id=${id}` });
module.exports = [
  rss('간호사신문', 'kr', 'ai', 'https://www.nursenews.co.kr/rss/allArticle.xml'),
  rss('청년의사', 'kr', 'ai', 'https://www.docdocdoc.co.kr/rss/allArticle.xml'),
  rss('의협신문', 'kr', 'ai', 'https://www.doctorsnews.co.kr/rss/allArticle.xml'),
  rss('의학신문', 'kr', 'ai', 'https://www.bosa.co.kr/rss/allArticle.xml'),
  rss('메디칼업저버', 'kr', 'ai', 'https://www.monews.co.kr/rss/allArticle.xml'),
  rss('AI타임스', 'kr', 'ai', 'https://www.aitimes.com/rss/allArticle.xml'),
  rss('전자신문', 'kr', 'ai', 'https://rss.etnews.com/04046.xml'),
  rss('ZDNet Korea', 'kr', 'ai', 'https://zdnet.co.kr/feed'),
  rss('MIT Technology Review', 'int', 'ai', 'https://www.technologyreview.com/topic/artificial-intelligence/feed/'),
  rss('BBC News', 'int', 'ai', 'https://feeds.bbci.co.uk/news/technology/rss.xml'),
  rss('IEEE Spectrum', 'int', 'ai', 'https://spectrum.ieee.org/feeds/topic/artificial-intelligence.rss'),
  rss('ScienceDaily', 'int', 'ai', 'https://www.sciencedaily.com/rss/computers_math/artificial_intelligence.xml'),
  rss('MIT News', 'int', 'ai', 'https://news.mit.edu/rss/topic/artificial-intelligence2'),
  rss('Nurse.org', 'int', 'ai', 'https://nurse.org/feed/'),
  rss('WHO', 'int', 'ai', 'https://www.who.int/rss-feeds/news-english.xml'),
  channel('AI Nurses Network', 'int', 'all', 'UCavb447TmIdCICmik0nC9yQ'),
  channel('국제간호협의회(ICN)', 'int', 'ai', 'UCIjo7AQBo8hYSUGZFOzFBLQ'),
  channel('세계보건기구(WHO)', 'int', 'ai', 'UC07-dOwgza1IguKA86jqxNA'),
  channel('개인정보보호위원회TV', 'kr', 'ai', 'UCw2JwMaSmtR5VRnc9WjH3Hg'),
  channel('YTN', 'kr', 'ai', 'UChlgI3UHCOnwUGzWzbJ3H5w'),
  channel('MBCNEWS', 'kr', 'ai', 'UCF4Wxdo3inmxP-Y59wXDsFw'),
  channel('KBS News', 'kr', 'ai', 'UCcQTRi69dsVYHN3exePtZ1A'),
  channel('SBS 뉴스', 'kr', 'ai', 'UCkinYTS9IHqOEwR1Sze2JTw'),
  channel('BBC News 코리아', 'kr', 'ai', 'UCIDOGTbwTBHZ5YoR9Xjcp-w'),
  channel('EBSCulture (EBS 교양)', 'kr', 'ai', 'UCl_tB4AqPkkxuYcJQHz6dMw'),
  channel('EBSDocumentary (EBS 다큐)', 'kr', 'ai', 'UCFCtZJTuJhE18k8IXwmXTYQ'),
  channel('TED', 'int', 'ai', 'UCAuUUnT6oDeKwE6v1NGQxug'),
  channel('AI In Context', 'int', 'all', 'UCwicfou4Ewu-koikmga-bEg')
];
