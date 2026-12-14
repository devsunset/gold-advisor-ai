#!/bin/bash
# 금 시세 API 서버 중지
# 사용: ./stop.sh  (server 폴더에서 실행)

set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd -P)"
PID_FILE="$SCRIPT_DIR/server.pid"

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

PID=""
if [ -f "$PID_FILE" ]; then
  RECORDED_PID="$(cat "$PID_FILE" 2>/dev/null || true)"
  if [[ "$RECORDED_PID" =~ ^[0-9]+$ ]] \
    && kill -0 "$RECORDED_PID" 2>/dev/null \
    && pid_is_this_server "$RECORDED_PID"; then
    PID="$RECORDED_PID"
  fi
fi

# 복구 과정에서 기록된 PID가 틀렸거나 없으면 실제 서버 프로세스를 찾아 확인한다.
if [ -z "$PID" ]; then
  mapfile -t RUNNING_SERVER_PIDS < <(find_server_pids)
  if [ "${#RUNNING_SERVER_PIDS[@]}" -eq 1 ]; then
    PID="${RUNNING_SERVER_PIDS[0]}"
  elif [ "${#RUNNING_SERVER_PIDS[@]}" -gt 1 ]; then
    echo "오류: 이 디렉터리에서 실행 중인 서버가 여러 개입니다: ${RUNNING_SERVER_PIDS[*]}" >&2
    exit 1
  else
    rm -f "$PID_FILE"
    echo "실행 중인 서버가 없습니다."
    exit 0
  fi
fi

# PID 파일이 잘못된 경우 발견한 서버의 PID로 교정한 다음 종료한다.
printf '%s\n' "$PID" > "$PID_FILE" || {
  echo "오류: PID 파일을 기록하지 못했습니다: $PID_FILE" >&2
  exit 1
}

kill "$PID" || {
  echo "오류: 서버 프로세스 종료 요청에 실패했습니다 (PID $PID)." >&2
  exit 1
}

for _ in {1..10}; do
  if ! kill -0 "$PID" 2>/dev/null || ! pid_is_this_server "$PID"; then
    rm -f "$PID_FILE"
    echo "서버 중지됨 (PID $PID)"
    exit 0
  fi
  sleep 1
done

echo "오류: 종료 요청 후에도 프로세스가 남아 있습니다 (PID $PID). PID 파일은 유지했습니다." >&2
exit 1
