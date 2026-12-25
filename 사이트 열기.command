#!/bin/zsh -l
# 더블클릭하면 내 컴퓨터에서 사이트가 열립니다. 이 창을 닫으면 끝납니다.
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null; then
  echo "Node.js가 없습니다. https://nodejs.org 에서 설치한 뒤 다시 실행하세요."
  exit 1
fi
(sleep 1; open "http://localhost:4173") &
node tools/serve.js
