#!/usr/bin/env python3
"""Runs sd-cli generate with its watch option, which generates the TypeScript of the window again whenever its Swift
declarations change."""

import os
import subprocess
import sys
from pathlib import Path

# The scripts work from the project's root, wherever they're started from.
root = Path(__file__).resolve().parent.parent
os.chdir(root)

generate = ["swift", "run", "sd-cli", "generate", "Sources/CreateAppAssistant", "-e", "ts", "-r", ".", "-w"]
try:
    sys.exit(subprocess.run(generate).returncode)
except KeyboardInterrupt:
    pass
