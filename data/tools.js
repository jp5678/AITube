// 학습 도구 화면의 묶음. tools에는 data/resources.js의 id를 적습니다.
AIN.data.toolGroups = [
  { name: '질문으로 논문 찾기', note: '궁금한 것을 문장으로 물으면 관련 논문과 요약을 보여 줍니다.', tools: ['r-ai-consensus', 'r-ai-elicit', 'r-ai-dbpia', 'r-ai-semantic', 'r-ai-asta', 'r-ai-undermind', 'r-ai-keenious'] },
  { name: '주제를 넓게 조사하기', note: '처음 만나는 주제의 전체 모습을 잡을 때 씁니다. 보고서에 붙은 출처를 하나씩 열어 확인하세요.', tools: ['r-ai-liner', 'r-ai-deepresearch'] },
  { name: '연구의 흐름을 그림으로 보기', note: '논문 한 편에서 출발해 이어진 연구를 지도로 살펴봅니다.', tools: ['r-ai-rabbit', 'r-ai-connected', 'r-ai-litmaps', 'r-ai-okmaps'] },
  { name: '어려운 논문 읽기', note: '모르는 부분을 물어보며 읽습니다. 요약만 보지 말고 원문과 함께 보세요.', tools: ['r-tool-notebook', 'r-ai-chatpdf', 'r-ai-explain'] },
  { name: '근거를 확인하고 관리하기', note: '인용이 맞는지 확인하고, 찾은 논문을 고르고, 참고문헌을 정리합니다.', tools: ['r-ai-scite', 'r-ai-rayyan', 'r-ai-zotero'] },
  { name: '내용을 그림으로 정리하기', note: '글로 된 내용을 도식이나 마인드맵으로 바꿔 이해하고 발표합니다.', tools: ['r-ai-napkin', 'r-ai-mapify', 'r-ai-heuristica'] }
];
