#!/usr/bin/env bash
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
backup_dir=${BACKUP_DIRECTORY:-/var/backups/luna-rose}
mkdir -p "$backup_dir"
archive="$backup_dir/store-$(date -u +%Y%m%dT%H%M%S)-$$.tar.gz"

if ! docker compose --env-file .env.production -f compose.production.yml exec -T api python - >"$archive" <<'PY'
import os
import sqlite3
import sys
import tarfile
import tempfile
from pathlib import Path

database = Path(os.environ["STORE_DATABASE_PATH"])
with tempfile.TemporaryDirectory() as scratch:
    snapshot = Path(scratch) / "store.db"
    source = sqlite3.connect(f"{database.as_uri()}?mode=ro", uri=True)
    target = sqlite3.connect(snapshot)
    try:
        source.backup(target)
    finally:
        target.close()
        source.close()
    with tarfile.open(fileobj=sys.stdout.buffer, mode="w|gz") as archive:
        archive.add(snapshot, arcname="store.db")
        uploads = database.parent / "uploads"
        if uploads.exists():
            archive.add(uploads, arcname="uploads")
PY
then
  rm -f "$archive"
  echo "Backup failed." >&2
  exit 1
fi
echo "Created backup: $archive"
