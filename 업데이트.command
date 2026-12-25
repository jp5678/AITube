#!/bin/zsh -l
# 더블클릭하면 새 뉴스, 논문, 영상을 모아 사이트에 넣습니다.
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null; then
  echo "Node.js가 없습니다. https://nodejs.org 에서 설치한 뒤 다시 실행하세요."
else
  node tools/update.js
fi
echo
echo "이 창은 닫아도 됩니다."
