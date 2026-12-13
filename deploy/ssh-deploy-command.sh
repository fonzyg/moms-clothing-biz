#!/usr/bin/env bash
# Installed outside the checkout and used as the SSH key's forced command.
set -euo pipefail
if [ "${SSH_ORIGINAL_COMMAND:-}" = "check" ]; then
  echo "Restricted Luna & Rose deployment access is ready."
  if [ -f /var/lib/luna-rose-deployed-commit ]; then
    cat /var/lib/luna-rose-deployed-commit
  fi
  exit 0
fi
if [[ "${SSH_ORIGINAL_COMMAND:-}" =~ ^deploy\ ([0-9a-f]{40})$ ]]; then
  commit=${BASH_REMATCH[1]}
  cd /opt/luna-rose
  exec 9>/run/lock/luna-rose-deploy.lock
  flock -w 900 9
  if ! git diff --quiet || ! git diff --cached --quiet; then
    echo "Resolve tracked server changes before deploying." >&2
    exit 1
  fi
  git fetch origin main
  if [ "$(git rev-parse origin/main)" != "$commit" ]; then
    echo "A newer commit is available; skipping this older deployment."
    exit 0
  fi
  git switch main
  git merge --ff-only origin/main
  if [ "$(git rev-parse HEAD)" != "$commit" ]; then
    echo "Server checkout does not match the verified commit." >&2
    exit 1
  fi
  export LUNA_ROSE_DEPLOY_LOCK_HELD=1
  exec bash scripts/deploy.sh main "$commit"
fi
echo "This key only accepts a verified deployment command." >&2
exit 126
