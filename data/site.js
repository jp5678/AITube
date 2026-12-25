// 사이트 공통 설정. 학기나 과목명이 바뀌면 여기만 고치면 됩니다.
window.AIN = window.AIN || {};
AIN.data = AIN.data || {};
AIN.data.site = {
  name: 'AITube 간호',
  course: '디지털리터러시와 AI활용',
  audience: '간호학과',
  repo: 'jp5678/AITube',      // 영상 등록 요청을 받는 GitHub 저장소
  checked: '2026-12-25',      // 자료를 마지막으로 확인한 날
  currentWeek: 1,             // 홈 화면의 "이번 주"로 표시할 주차
  phases: [
    { id: 'base', name: '기초', from: 1, to: 5, note: '정보를 가려 읽고 AI의 원리를 이해합니다' },
    { id: 'use', name: '활용', from: 6, to: 10, note: '공부와 과제에 AI를 바르게 써 봅니다' },
    { id: 'duty', name: '책임', from: 11, to: 15, note: '미래, 윤리, 법의 관점에서 판단합니다' }
  ],
  topics: {
    basics: 'AI 기초', learning: '학습·교육', evidence: '근거·검색', practice: '간호 현장',
    privacy: '개인정보', ethics: '윤리·안전', policy: '정책·법', future: 'AI의 미래·위험'
  },
  types: { official: '공식 문서', paper: '연구 논문', news: '언론 보도', report: '보고서', tool: '학습 도구' }
};
