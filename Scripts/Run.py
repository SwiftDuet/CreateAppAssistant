#!/usr/bin/env python3
"""Build the frontend, pack Main.cassette, and launch a debug build."""

import os
import subprocess
import sys
from pathlib import Path

# Always run from the project root regardless of the caller's working directory.
root = Path(__file__).resolve().parent.parent
os.chdir(root)

for command in (
    [sys.executable, "Scripts/BuildFrontend.py"],
    [
        "swift", "run", "sd-cli", "cassette", "pack", "Sources/Frontend",
        "--output", "Sources/CreateAppAssistant/Frontend/Main.cassette",
    ],  # fmt: skip
    ["swift", "run", "CreateAppAssistant"],
):
    if subprocess.run(command).returncode != 0:
        sys.exit(1)
