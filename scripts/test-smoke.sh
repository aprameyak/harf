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
BASE="http://127.0.0.1:$PORT"
JAR_ADMIN="$(mktemp)"
JAR_GUEST="$(mktemp)"
sign_in() {
  jar="$1"; provider="$2"; shift 2
  token=$(curl -s -c "$jar" -b "$jar" "$BASE/api/auth/csrf" | sed -n 's/.*"csrfToken":"\([^"]*\)".*/\1/p')
  curl -s -o /dev/null -c "$jar" -b "$jar" -X POST "$BASE/api/auth/callback/$provider" --data-urlencode "csrfToken=$token" --data-urlencode "json=true" "$@"
}
authed_status() {
  jar="$1"; path="$2"
  curl -s -o /dev/null -b "$jar" -w "%{http_code} %{redirect_url}" "$BASE$path"
}
if [ -n "${ADMIN_PASSWORD:-}" ]; then
  sign_in "$JAR_ADMIN" credentials --data-urlencode "email=${ADMIN_EMAIL:-admin@harf.app}" --data-urlencode "password=$ADMIN_PASSWORD"
  for path in /learn /progress /review /practice /admin; do
    res=$(authed_status "$JAR_ADMIN" "$path")
    echo "admin $path $res"
    code=${res%% *}
    if [ "$code" != "200" ] && [ "$code" != "307" ]; then fail=1; fi
    if [[ "$res" == *"/login"* ]]; then fail=1; fi
  done
else
  echo "ADMIN_PASSWORD not set: skipping the admin sign-in checks"
fi
JAR_LIVE="$(mktemp)"
sign_in "$JAR_LIVE" guest
res=$(authed_status "$JAR_LIVE" /onboarding)
echo "guest /onboarding $res"
code=${res%% *}
if [ "$code" != "200" ] || [[ "$res" == *"/login"* ]]; then fail=1; fi
sign_in "$JAR_GUEST" guest
GUEST_ID=$(curl -s -b "$JAR_GUEST" "$BASE/api/auth/session" | sed -n 's/.*"id":"\([^"]*\)".*/\1/p')
if [ -z "$GUEST_ID" ]; then echo "guest sign-in gave no session"; fail=1; else
  npx tsx scripts/smoke-delete-user.ts "$GUEST_ID" >/dev/null 2>&1 || { echo "could not delete the guest"; fail=1; }
  JAR_AGAIN="$(mktemp)"
  cp "$JAR_GUEST" "$JAR_AGAIN"
  for path in /learn /progress /review /practice /onboarding /admin /lesson/x; do
    res=$(authed_status "$JAR_AGAIN" "$path")
    echo "deleted guest $path $res"
    code=${res%% *}
    if [ "$code" != "307" ] || [[ "$res" != *"/login"* ]]; then fail=1; fi
  done
fi
if grep -qiE "error|failed to load" "$LOG"; then echo "server log has errors:"; cat "$LOG"; fail=1; fi
exit $fail
