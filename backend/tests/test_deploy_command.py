from __future__ import annotations

import os
import subprocess
from pathlib import Path

import pytest


@pytest.mark.parametrize("command", ["", "id", "bash", "deploy main", "deploy " + "a" * 40 + "; id", "check\nid"])
def test_deployment_key_rejects_commands_outside_its_scope(command):
    script = Path(__file__).resolve().parents[2] / "deploy" / "ssh-deploy-command.sh"
    result = subprocess.run(
        ["bash", str(script)], env={**os.environ, "SSH_ORIGINAL_COMMAND": command},
        capture_output=True, text=True, check=False,
    )
    assert result.returncode == 126
    assert "only accepts a verified deployment" in result.stderr


def test_deployment_key_has_a_read_only_connection_check():
    script = Path(__file__).resolve().parents[2] / "deploy" / "ssh-deploy-command.sh"
    result = subprocess.run(
        ["bash", str(script)], env={**os.environ, "SSH_ORIGINAL_COMMAND": "check"},
        capture_output=True, text=True, check=False,
    )
    assert result.returncode == 0
    assert "deployment access is ready" in result.stdout
