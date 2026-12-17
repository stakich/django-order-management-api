#!/usr/bin/env bash
# Usage: deploy.sh <commit-sha>
# Releases the images built for that commit and rolls back if the app is not ready.
set -euo pipefail

new_sha="$1"
health_url="https://13.53.138.122/api/health/ready/"

cd "$(dirname "$0")/.."

old_sha=$(docker inspect shop-deploy-web-1 --format '{{.Config.Image}}' | cut -d: -f2)

release() {
  local dc=(docker compose -p shop-deploy
    -f compose.yaml -f compose.deploy.yaml -f compose.registry.yaml)
  export RELEASE_SHA="$1"
  # Pull every service: `up --pull never` below fails on any missing image (e.g. redis).
  "${dc[@]}" pull &&
    "${dc[@]}" up -d --no-build --pull never
}

ready() {
  for _ in $(seq 30); do
    curl -fsS --max-time 5 "$health_url" >/dev/null && return 0
    sleep 5
  done
  return 1
}

if release "$new_sha" && ready; then
  echo "Deployed $new_sha"
  exit 0
fi

echo "Deploy of $new_sha failed, rolling back to $old_sha" >&2
release "$old_sha"
ready && echo "Rolled back to $old_sha" >&2
exit 1
