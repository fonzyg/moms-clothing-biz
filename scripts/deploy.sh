#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
branch=${1:-$(git branch --show-current)}
git check-ref-format --branch "$branch" >/dev/null
if [ ! -f .env.production ]; then
  echo "Run bash scripts/setup-production.sh first."
  exit 1
fi
if ! git diff --quiet || ! git diff --cached --quiet; then
  echo "Tracked files have local changes. Resolve them before deploying."
  exit 1
fi
git fetch origin "$branch"
git switch "$branch"
git merge --ff-only "origin/$branch"
bash scripts/backup-store.sh
docker compose --env-file .env.production -f compose.production.yml config --quiet
docker compose --env-file .env.production -f compose.production.yml run --rm --no-deps caddy \
  caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
docker compose --env-file .env.production -f compose.production.yml up --build --detach
docker compose --env-file .env.production -f compose.production.yml ps
