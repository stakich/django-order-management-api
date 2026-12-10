#!/usr/bin/env bash
# Run by a systemd timer: deploys the newest commit on main once CI has published its images.
set -euo pipefail

main() {
  local repo_dir image failed_file sha running
  repo_dir=$(cd "$(dirname "$0")/.." && pwd)
  image="ghcr.io/stakich/django-order-management-api"
  failed_file="${STATE_DIRECTORY:-/var/lib/shop-deploy}/failed_sha"

  sudo -u ubuntu git -C "$repo_dir" fetch -q origin main
  sha=$(sudo -u ubuntu git -C "$repo_dir" rev-parse origin/main)
  running=$(docker inspect shop-deploy-web-1 --format '{{.Config.Image}}' | cut -d: -f2)

  [ "$sha" = "$running" ] && return 0
  [ "$sha" = "$(cat "$failed_file" 2>/dev/null)" ] && return 0

  # Images exist only after the tests pass; try again on the next run if they are missing.
  if ! docker pull -q "$image:$sha" >/dev/null || ! docker pull -q "$image-storefront:$sha" >/dev/null; then
    echo "Images for $sha are not published yet"
    return 0
  fi

  sudo -u ubuntu git -C "$repo_dir" merge -q --ff-only "$sha"

  if ! bash "$repo_dir/deploy/deploy.sh" "$sha"; then
    echo "$sha" > "$failed_file"
    return 1
  fi
}

main "$@"
