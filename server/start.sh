#!/bin/bash
# 금 시세 API 서버 기동 (포트 9443, HTTP 또는 HTTPS)
# 사용: ./start.sh  (server 폴더에서 실행)

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR"

PORT=9443
PID_FILE="$SCRIPT_DIR/server.pid"
SSL_CERT="/workspace/app/ssl/certificate.crt"
SSL_KEY="/workspace/app/ssl/private.key"

if [ -f "$PID_FILE" ]; then
  OLD_PID=$(cat "$PID_FILE")
  if kill -0 "$OLD_PID" 2>/dev/null; then
    echo "이미 실행 중입니다 (PID $OLD_PID). 중지하려면 ./stop.sh"
    exit 1
  fi
  rm -f "$PID_FILE"
fi

if [ -f "$SSL_CERT" ] && [ -f "$SSL_KEY" ]; then
  echo "HTTPS로 기동 (포트 $PORT)"
  nohup node index.js "$PORT" --https --cert "$SSL_CERT" --key "$SSL_KEY" >> server.log 2>&1 &
else
  echo "HTTP로 기동 (포트 $PORT)"
  nohup node index.js "$PORT" >> server.log 2>&1 &
fi

echo $! > "$PID_FILE"
echo "서버 기동됨 (PID $(cat "$PID_FILE")). 로그: $SCRIPT_DIR/server.log"
