#!/bin/sh
# 게임(eco-quest.kr/game) 소스를 Capacitor 의 www(로컬 번들)로 복사합니다.
# 사용: sh scripts/bundle-web.sh [게임 소스 디렉터리]
#   기본값은 이 저장소 옆의 웹 저장소 checkout 입니다(GAME_SRC 환경변수로 바꿀 수 있음).
set -eu
SRC="${1:-${GAME_SRC:-../ecoquest/game}}"
if [ ! -f "$SRC/index.html" ]; then
  echo "게임 소스를 찾지 못했습니다: $SRC" >&2
  exit 1
fi
mkdir -p www
for f in "$SRC"/*; do
  [ -f "$f" ] && cp "$f" www/
done
# 앱에는 PWA 매니페스트가 필요 없습니다(로컬 오리진). index.html 의 매니페스트 링크만 뺍니다.
sed -i.bak 's#<link rel="manifest" href="/manifest.json">##' www/index.html
rm -f www/index.html.bak
echo "bundled $(ls www | wc -l | tr -d ' ') files from $SRC -> www"
