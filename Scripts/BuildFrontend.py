#!/usr/bin/env python3
"""Build the Vite frontend from FrontendSource into Sources/Frontend.

Regenerates TypeScript window bindings with sd-cli generate, installs npm dependencies
if missing, clears previous build output (preserving .gitignore), and runs `npm run build`.
"""

import os
import shutil
import subprocess
import sys
from pathlib import Path

# Always run from the project root regardless of the caller's working directory.
root = Path(__file__).resolve().parent.parent
os.chdir(root)
source = Path("FrontendSource")
destination = Path("Sources/Frontend")
npm = shutil.which("npm")
if npm is None:
    sys.exit("npm was not found on PATH. Install Node.js to build the frontend.")


def run(command, cwd="."):
    """Run a command and exit immediately if it returns a non-zero status."""
    if subprocess.run(command, cwd=cwd).returncode != 0:
        sys.exit(1)


run(["swift", "run", "sd-cli", "generate", "Sources/CreateAppAssistant", "-e", "ts", "-r", "."])
if not (source / "node_modules").is_dir():
    run([npm, "ci"], source)

destination.mkdir(parents=True, exist_ok=True)
for item in destination.iterdir():
    if item.name != ".gitignore":
        shutil.rmtree(item) if item.is_dir() else item.unlink()

run([npm, "run", "build"], source)
