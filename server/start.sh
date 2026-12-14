#!/bin/bash
# 금 시세 API 서버 기동 (포트 9443, HTTP 또는 HTTPS)
# 사용: ./start.sh  (server 폴더에서 실행)

set -o pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd -P)"
cd "$SCRIPT_DIR" || exit 1

PORT=9443
PID_FILE="$SCRIPT_DIR/server.pid"
LOG_FILE="$SCRIPT_DIR/server.log"
SSL_CERT="/workspace/app/ssl/certificate.crt"
SSL_KEY="/workspace/app/ssl/private.key"

resolve_node() {
  local nvm_dir latest_version

  NODE_BIN="$(command -v node || command -v nodejs || true)"
  if [ -n "$NODE_BIN" ]; then
    return 0
  fi

  nvm_dir="${NVM_DIR:-$HOME/.nvm}"
  if [ -s "$nvm_dir/nvm.sh" ]; then
    # nvm은 보통 대화형 셸에서만 초기화되므로 서버 스크립트에서 직접 불러온다.
    # shellcheck source=/dev/null
    . "$nvm_dir/nvm.sh"
    if command -v nvm >/dev/null 2>&1; then
      nvm use default >/dev/null 2>&1 || true
      if ! command -v node >/dev/null 2>&1; then
        latest_version="$(find "$nvm_dir/versions/node" -mindepth 1 -maxdepth 1 -type d -name 'v*' -printf '%f\n' 2>/dev/null | sort -V | tail -n 1)"
        if [ -n "$latest_version" ]; then
          nvm use "${latest_version#v}" >/dev/null 2>&1 || true
        fi
      fi
    fi
  fi

  NODE_BIN="$(command -v node || command -v nodejs || true)"
  [ -n "$NODE_BIN" ]
}

pid_is_this_server() {
  local pid="$1" process_cwd process_cmd
  [ -r "/proc/$pid/cmdline" ] || return 1
  process_cwd="$(readlink -f "/proc/$pid/cwd" 2>/dev/null || true)"
  process_cmd="$(tr '\0' ' ' < "/proc/$pid/cmdline" 2>/dev/null || true)"
  [ "$process_cwd" = "$SCRIPT_DIR" ] && [[ "$process_cmd" == *"index.js"* ]]
}

find_server_pids() {
  local proc_dir pid
  for proc_dir in /proc/[0-9]*; do
    [ -d "$proc_dir" ] || continue
    pid="${proc_dir##*/}"
    if pid_is_this_server "$pid"; then
      printf '%s\n' "$pid"
    fi
  done
}

if ! resolve_node; then
  echo "오류: node를 찾을 수 없습니다. Node.js 또는 nvm 설치를 확인하세요." >&2
  exit 1
fi

if [ -f "$PID_FILE" ]; then
  OLD_PID="$(cat "$PID_FILE" 2>/dev/null || true)"
  if [[ "$OLD_PID" =~ ^[0-9]+$ ]] && kill -0 "$OLD_PID" 2>/dev/null; then
    if pid_is_this_server "$OLD_PID"; then
      echo "이미 실행 중입니다 (PID $OLD_PID). 중지하려면 ./stop.sh"
      exit 1
    fi
    echo "오류: PID 파일의 PID $OLD_PID 는 이 서버 프로세스가 아닙니다. 파일을 확인하세요: $PID_FILE" >&2
    exit 1
  fi
  rm -f "$PID_FILE"
fi

# PID 파일이 예전 실행에서 잘못 기록됐더라도 같은 디렉터리의 서버를 찾아 중복 기동을 막는다.
mapfile -t RUNNING_SERVER_PIDS < <(find_server_pids)
if [ "${#RUNNING_SERVER_PIDS[@]}" -gt 0 ]; then
  if [ "${#RUNNING_SERVER_PIDS[@]}" -eq 1 ]; then
    printf '%s\n' "${RUNNING_SERVER_PIDS[0]}" > "$PID_FILE"
    echo "이미 실행 중인 서버를 찾았습니다 (PID ${RUNNING_SERVER_PIDS[0]}). 중지하려면 ./stop.sh"
  else
    echo "오류: 이 디렉터리에서 실행 중인 서버가 여러 개입니다: ${RUNNING_SERVER_PIDS[*]}" >&2
  fi
  exit 1
fi

if [ -f "$SSL_CERT" ] && [ -f "$SSL_KEY" ]; then
  echo "HTTPS로 기동 (포트 $PORT)"
  nohup "$NODE_BIN" index.js "$PORT" --https --cert "$SSL_CERT" --key "$SSL_KEY" >> "$LOG_FILE" 2>&1 &
else
  echo "HTTP로 기동 (포트 $PORT)"
  nohup "$NODE_BIN" index.js "$PORT" >> "$LOG_FILE" 2>&1 &
fi

SERVER_PID=$!
sleep 1
if ! kill -0 "$SERVER_PID" 2>/dev/null || ! pid_is_this_server "$SERVER_PID"; then
  rm -f "$PID_FILE"
  echo "오류: 서버 프로세스가 정상 기동하지 않았습니다. 로그를 확인하세요: $LOG_FILE" >&2
  tail -n 20 "$LOG_FILE" 2>/dev/null || true
  exit 1
fi

if ! printf '%s\n' "$SERVER_PID" > "$PID_FILE"; then
  kill "$SERVER_PID" 2>/dev/null || true
  echo "오류: PID 파일을 기록하지 못했습니다: $PID_FILE" >&2
  exit 1
fi
echo "서버 기동 확인됨 (PID $SERVER_PID). 로그: $LOG_FILE"
