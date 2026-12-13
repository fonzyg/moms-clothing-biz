"""Change the Caddy owner password without storing plaintext in Git or argv."""

from __future__ import annotations

import os
import re
import subprocess
import tempfile
from getpass import getpass
from pathlib import Path


def private_write(path: Path, contents: str) -> None:
    with tempfile.NamedTemporaryFile(mode="w", dir=path.parent, prefix=".admin-password-", delete=False) as temporary:
        temporary.write(contents)
        temporary_path = Path(temporary.name)
    os.chmod(temporary_path, 0o600)
    os.replace(temporary_path, path)


def change_password(project: Path) -> None:
    config = project / ".env.production"
    original = config.read_text()
    if not re.search(r"^ADMIN_PASSWORD_HASH=", original, flags=re.MULTILINE):
        raise ValueError("ADMIN_PASSWORD_HASH is missing from .env.production.")
    password = getpass("New owner password: ")
    confirmation = getpass("Repeat new owner password: ")
    if not password or password != confirmation:
        raise ValueError("Passwords must be nonempty and match. Nothing was changed.")
    result = subprocess.run(
        ["docker", "run", "--rm", "-i", "caddy:2-alpine", "caddy", "hash-password"],
        input=password, text=True, capture_output=True, check=True,
    )
    password_hash = result.stdout.strip()
    if not re.fullmatch(r"\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}", password_hash):
        raise ValueError("Caddy did not return a valid password hash. Nothing was changed.")
    updated = re.sub(
        r"^ADMIN_PASSWORD_HASH=.*$",
        lambda _match: f"ADMIN_PASSWORD_HASH='{password_hash}'",
        original, flags=re.MULTILINE,
    )
    compose = ["docker", "compose", "--env-file", str(config), "-f", str(project / "compose.production.yml")]
    private_write(config, updated)
    try:
        subprocess.run([*compose, "config", "--quiet"], check=True)
        subprocess.run([*compose, "up", "--detach", "--no-deps", "caddy"], check=True)
    except subprocess.CalledProcessError:
        private_write(config, original)
        subprocess.run([*compose, "up", "--detach", "--no-deps", "caddy"], check=False)
        raise RuntimeError("The update failed; the previous password configuration was restored.") from None
    print("Owner password updated. Username: owner. Your browser may ask you to sign in again.")


if __name__ == "__main__":
    try:
        change_password(Path(__file__).resolve().parents[1])
    except (OSError, ValueError, RuntimeError, subprocess.CalledProcessError) as error:
        raise SystemExit(str(error)) from None
