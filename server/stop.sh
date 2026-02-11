#!/bin/bash
# 금 시세 API 서버 중지
# 사용: ./stop.sh  (server 폴더에서 실행)

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PID_FILE="$SCRIPT_DIR/server.pid"

if [ ! -f "$PID_FILE" ]; then
  echo "실행 중인 서버가 없습니다."
  exit 0
fi

PID=$(cat "$PID_FILE")
if kill -0 "$PID" 2>/dev/null; then
  kill "$PID"
  echo "서버 중지됨 (PID $PID)"
else
  echo "프로세스가 이미 종료되었습니다 (PID $PID)"
fi
rm -f "$PID_FILE"
