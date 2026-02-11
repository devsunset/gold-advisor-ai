#!/bin/bash
# 금 시세 API 서버 재시작 (중지 후 기동)
# 사용: ./restart.sh  (server 폴더에서 실행)

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR"

./stop.sh
sleep 2
./start.sh
