#!/usr/bin/env python3
"""Regenerate TypeScript window bindings once via sd-cli generate."""

import os
import subprocess
import sys
from pathlib import Path

# Always run from the project root regardless of the caller's working directory.
root = Path(__file__).resolve().parent.parent
os.chdir(root)

generate = ["swift", "run", "sd-cli", "generate", "Sources/CreateAppAssistant", "-e", "ts", "-r", "."]
sys.exit(subprocess.run(generate).returncode)
