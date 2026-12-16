#!/usr/bin/env python3
"""Format Swift source files with swiftformat using .swiftformat."""

import os
import subprocess
import sys
from pathlib import Path

# Always run from the project root regardless of the caller's working directory.
root = Path(__file__).resolve().parent.parent
os.chdir(root)

sys.exit(subprocess.run(["swiftformat", "Package.swift", "Sources", "Tests"]).returncode)
