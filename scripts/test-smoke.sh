#!/usr/bin/env bash
set -u
PORT="${PORT:-3107}"
LOG="$(mktemp)"
npx next start -p "$PORT" >"$LOG" 2>&1 &
PID=$!
cleanup() { kill "$PID" 2>/dev/null; wait "$PID" 2>/dev/null; }
trap cleanup EXIT
for _ in $(seq 1 60); do
  if curl -s -o /dev/null "http://127.0.0.1:$PORT/login"; then break; fi
  sleep 1
done
fail=0
for path in /learn /onboarding /admin /review /progress /practice /lesson/x; do
  code=$(curl -s -o /dev/null -w "%{http_code}" "http://127.0.0.1:$PORT$path")
  loc=$(curl -s -o /dev/null -w "%{redirect_url}" "http://127.0.0.1:$PORT$path")
  echo "$path $code $loc"
  if [ "$code" != "307" ] || [[ "$loc" != *"/login"* ]]; then fail=1; fi
done
for path in / /login /signup; do
  code=$(curl -s -o /dev/null -w "%{http_code}" "http://127.0.0.1:$PORT$path")
  echo "$path $code"
  if [ "$code" != "200" ]; then fail=1; fi
done
if grep -qiE "error|failed to load" "$LOG"; then echo "server log has errors:"; cat "$LOG"; fail=1; fi
exit $fail
