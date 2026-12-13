from __future__ import annotations

import runpy
import subprocess
from pathlib import Path

import pytest


def test_owner_password_change_keeps_plaintext_out_of_config_and_arguments(tmp_path, monkeypatch):
    script = Path(__file__).resolve().parents[2] / "scripts" / "change-admin-password.py"
    module = runpy.run_path(str(script))
    config = tmp_path / ".env.production"
    config.write_text("DOMAIN=example.com\nADMIN_PASSWORD_HASH='old'\nOTHER=value\n")
    password = "private-test-password"
    calls = []
    monkeypatch.setitem(module["change_password"].__globals__, "getpass", lambda _prompt: password)

    def run(args, **kwargs):
        calls.append((args, kwargs))
        return subprocess.CompletedProcess(args, 0, stdout="$2a$14$" + "A" * 53)

    monkeypatch.setattr(subprocess, "run", run)
    module["change_password"](tmp_path)
    assert password not in config.read_text()
    assert "OTHER=value" in config.read_text()
    assert "ADMIN_PASSWORD_HASH='$2a$14$" in config.read_text()
    assert config.stat().st_mode & 0o777 == 0o600
    assert all(password not in str(args) for args, _kwargs in calls)
    assert calls[0][1]["input"] == password


def test_owner_password_mismatch_changes_nothing(tmp_path, monkeypatch):
    script = Path(__file__).resolve().parents[2] / "scripts" / "change-admin-password.py"
    module = runpy.run_path(str(script))
    config = tmp_path / ".env.production"
    original = "ADMIN_PASSWORD_HASH='old'\n"
    config.write_text(original)
    values = iter(["first", "second"])
    monkeypatch.setitem(module["change_password"].__globals__, "getpass", lambda _prompt: next(values))
    with pytest.raises(ValueError, match="match"):
        module["change_password"](tmp_path)
    assert config.read_text() == original


def test_owner_password_change_restores_previous_config_on_failure(tmp_path, monkeypatch):
    script = Path(__file__).resolve().parents[2] / "scripts" / "change-admin-password.py"
    module = runpy.run_path(str(script))
    config = tmp_path / ".env.production"
    original = "DOMAIN=example.com\nADMIN_PASSWORD_HASH='old'\n"
    config.write_text(original)
    monkeypatch.setitem(module["change_password"].__globals__, "getpass", lambda _prompt: "new")
    calls = 0

    def run(args, **kwargs):
        nonlocal calls
        calls += 1
        if calls == 3:
            raise subprocess.CalledProcessError(1, args)
        return subprocess.CompletedProcess(args, 0, stdout="$2a$14$" + "A" * 53)

    monkeypatch.setattr(subprocess, "run", run)
    with pytest.raises(RuntimeError, match="restored"):
        module["change_password"](tmp_path)
    assert config.read_text() == original
    assert calls == 4
