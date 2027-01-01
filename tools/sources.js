// 새 영상을 가져올 YouTube 채널. 채널을 더하려면 channel 줄을 하나 복사해 고친다.
// need: all 모두(AI 전문 채널), ai 제목에 AI가 있는 것
const channel = (name, region, need, id) => ({ name, region, need, url: `https://www.youtube.com/feeds/videos.xml?channel_id=${id}` });
module.exports = [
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
