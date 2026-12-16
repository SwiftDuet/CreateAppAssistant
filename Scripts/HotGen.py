#!/usr/bin/env python3
"""Watch Swift window declarations and regenerate TypeScript bindings on every save."""

import os
import subprocess
import sys
from pathlib import Path

# Always run from the project root regardless of the caller's working directory.
root = Path(__file__).resolve().parent.parent
os.chdir(root)

generate = ["swift", "run", "sd-cli", "generate", "Sources/CreateAppAssistant", "-e", "ts", "-r", ".", "-w"]
try:
    sys.exit(subprocess.run(generate).returncode)
except KeyboardInterrupt:
    pass
