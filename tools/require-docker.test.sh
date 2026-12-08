#!/usr/bin/env bash
set -e

helper="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/require-docker.sh"
test_directory=$(mktemp -d)
trap 'rm -rf "$test_directory"' EXIT
mkdir "$test_directory/bin"
cat > "$test_directory/bin/docker" <<'DOCKER'
#!/bin/sh
printf 'called\n' >> "$DOCKER_TEST_CALLS"
printf '%s\n' "$DOCKER_TEST_MESSAGE"
exit "$DOCKER_TEST_STATUS"
DOCKER
chmod +x "$test_directory/bin/docker"

export DOCKER_TEST_CALLS="$test_directory/calls"
export PATH="$test_directory/bin:$PATH"

check_case() {
  local name="$1" expected_status="$2" expected_message="$3"
  local status=0
  : > "$DOCKER_TEST_CALLS"
  bash "$helper" > "$test_directory/output" 2>&1 || status=$?
  if [[ "$status" != "$expected_status" ]]; then
    cat "$test_directory/output"
    echo "FAIL: $name (exit $status)"
    exit 1
  fi
  if [[ -n "$expected_message" ]] && ! grep -Fq "$expected_message" "$test_directory/output"; then
    cat "$test_directory/output"
    echo "FAIL: $name (missing diagnostic)"
    exit 1
  fi
  [[ $(wc -l < "$DOCKER_TEST_CALLS") -eq 1 ]]
  echo "PASS: $name"
}

export DOCKER_TEST_STATUS=0 DOCKER_TEST_MESSAGE='29.6.1'
check_case 'accessible daemon' 0 ''

export DOCKER_TEST_STATUS=1
export DOCKER_TEST_MESSAGE='permission denied while trying to connect to the docker API at unix:///var/run/docker.sock'
check_case 'permission denied exits immediately' 1 'Tài khoản hiện tại không có quyền'

export DOCKER_TEST_MESSAGE='Cannot connect to the Docker daemon at unix:///var/run/docker.sock. Is the docker daemon running?'
check_case 'unavailable endpoint' 1 'docker context show'

export DOCKER_TEST_MESSAGE='remote endpoint: connection refused'
check_case 'connection refused' 1 'Không kết nối được'

export DOCKER_TEST_MESSAGE='unexpected Docker configuration error'
check_case 'unexpected CLI error preserved' 1 'unexpected Docker configuration error'

status=0
PATH="$test_directory/empty" /bin/bash "$helper" > "$test_directory/output" 2>&1 || status=$?
[[ "$status" -eq 1 ]]
grep -Fq 'Không tìm thấy lệnh docker' "$test_directory/output"
echo 'PASS: missing Docker CLI'
