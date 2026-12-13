#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
branch=${1:-$(git branch --show-current)}
expected_commit=${2:-}
git check-ref-format --branch "$branch" >/dev/null
if [ -n "$expected_commit" ] && [[ ! "$expected_commit" =~ ^[0-9a-f]{40}$ ]]; then
  echo "Expected commit must be a full Git commit hash."
  exit 1
fi
if [ "${LUNA_ROSE_DEPLOY_LOCK_HELD:-}" != 1 ]; then
  exec 9>/run/lock/luna-rose-deploy.lock
  flock -w 900 9
fi
if [ ! -f .env.production ]; then
  echo "Run bash scripts/setup-production.sh first."
  exit 1
fi
if ! git diff --quiet || ! git diff --cached --quiet; then
  echo "Tracked files have local changes. Resolve them before deploying."
  exit 1
fi
git fetch origin "$branch"
if [ -n "$expected_commit" ] && [ "$(git rev-parse "origin/$branch")" != "$expected_commit" ]; then
  echo "A newer commit is available; skipping this older deployment."
  exit 0
fi
git switch "$branch"
git merge --ff-only "origin/$branch"
if [ -n "$expected_commit" ] && [ "$(git rev-parse HEAD)" != "$expected_commit" ]; then
  echo "The server checkout does not match the verified commit."
  exit 1
fi
bash scripts/backup-store.sh
docker compose --env-file .env.production -f compose.production.yml config --quiet
docker compose --env-file .env.production -f compose.production.yml run --rm --no-deps caddy \
  caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
docker compose --env-file .env.production -f compose.production.yml up --build --detach --wait --wait-timeout 180
docker compose --env-file .env.production -f compose.production.yml ps
git rev-parse HEAD > /var/lib/luna-rose-deployed-commit
