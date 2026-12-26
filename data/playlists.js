// 재생목록. 주차별 재생목록은 data/weeks.js에서 자동으로 만들어집니다.
AIN.data.playlists = [
  { id: 'start', name: 'AI 첫걸음', desc: '원리, 한계, 질문법, 안전까지 처음 한 번에 훑어봅니다.', videos: ['v-llm-ko', 'v-halluc-human', 'v-halluc-ebs', 'v-prompt-ebs', 'v-pipc-six'] },
  { id: 'fluency', name: 'AI Fluency 강좌', desc: '맡기기, 설명하기, 분별하기, 책임지기의 틀을 차례로 배웁니다.', videos: ['v-fluency-intro', 'v-fluency-why', 'v-fluency-4d', 'v-fluency-limits', 'v-fluency-description', 'v-fluency-discern'] },
  { id: 'halluc', name: '환각과 사실 확인', desc: 'AI가 왜 틀리는지 알고 확인하는 습관을 익힙니다.', videos: ['v-halluc-ebs', 'v-halluc-why', 'v-halluc-news', 'v-factcheck', 'v-fluency-discern'] },
  { id: 'report', name: '과제와 발표 준비', desc: '자료 찾기, 출처 표기, 글쓰기, 발표 자료, 저작권까지 과제 순서대로 봅니다.', videos: ['v-search-ai', 'v-cite-basic', 'v-cite-nrf', 'v-cite-ai', 'v-write-ebs', 'v-ppt-clean', 'v-card-canva', 'v-copy-tv', 'v-copy-ktv'] },
  { id: 'pubmed', name: 'PubMed 검색 익히기', desc: '3분 영상에서 시작해 실전 검색까지 이어집니다.', videos: ['v-pubmed-short', 'v-pubmed-basic', 'v-pubmed-real', 'v-pubmed-asan'] },
  { id: 'field', name: '간호 현장의 AI', desc: '음성 기록부터 패혈증 예측까지 병원 사례를 봅니다.', videos: ['v-voice-enr', 'v-voice-id', 'v-mayo-ambient', 'v-jtbc-care', 'v-himss', 'v-sepsis-nurse'] },
  { id: 'privacy', name: '개인정보 지키기', desc: 'AI를 쓰기 전에 알아야 할 개인정보 보호를 다룹니다.', videos: ['v-pipc-six', 'v-privacy-news', 'v-pipc-orbit', 'v-pipc-change'] },
  { id: 'hacking', name: '해킹 알고 막기', desc: 'AI를 이용한 해킹과 피싱, 병원의 랜섬웨어 피해를 보고 예방법을 생각합니다.', videos: ['v-h-novice', 'v-h-voice', 'v-h-kisa', 'v-h-clinic', 'v-h-kangwon', 'v-h-record', 'v-h-blood', 'v-h-inject', 'v-h-orbit', 'v-h-world', 'v-h-zero'] },
  { id: 'ethics', name: '편향과 윤리', desc: '의료 AI가 누구에게 불리할 수 있는지 살펴봅니다.', videos: ['v-bias-crash', 'v-bias-pbs', 'v-bias-tedx', 'v-tedx-ethics', 'v-ethics-zhang', 'v-ethics-oconnor'] },
  { id: 'llm', name: '언어모델 깊이 알기', desc: '원리를 더 알고 싶은 학생을 위한 긴 강연입니다.', videos: ['v-llm-ibm', 'v-karpathy-1h', 'v-karpathy-use', 'v-karpathy-deep'] },
  { id: 'agi', name: 'AGI와 초지능(ASI) 알아보기', desc: '좁은 AI, 범용인공지능(AGI), 초지능(ASI)의 뜻부터 정렬 문제와 반론까지 차례로 봅니다.', videos: ['v-f-agi-kbs', 'v-f-agi-ibm', 'v-f-singular1', 'v-f-singular2', 'v-f-kurzgesagt', 'v-f-asi-cbs', 'v-f-ng', 'v-f-openai', 'v-f-align', 'v-f-bostrom', 'v-f-ebs-control'] },
  { id: 'future', name: 'AI 2027과 2030', desc: '초지능이 언제 올지에 대한 예측을 모았습니다. 확정된 사실이 아니라 전망입니다.', videos: ['v-f-2027ko', 'v-f-2027', 'v-f-kokotajlo', 'v-f-economist', 'v-f-kurzweil', 'v-f-hassabis'] },
  { id: 'debate', name: 'AI와 인류 멸망, 찬반으로 보기', desc: '경고하는 전문가와 반박하는 전문가의 주장을 번갈아 봅니다.', videos: ['v-f-bbc', 'v-f-check', 'v-f-hinton-kbs', 'v-f-hinton-ted', 'v-f-lecun', 'v-f-bengio', 'v-f-normal', 'v-f-yudkowsky', 'v-f-bigtech', 'v-f-un', 'v-f-ebs'] }
];
