#!/usr/bin/env python3
"""Start the Vite dev server with HMR and open the UI in the default browser.

Serves at http://localhost:5173 (press Ctrl+C to stop). In a regular browser, the page
uses the mock backend in src/bridge/mock.ts. Use HotRun.py to run against the real Swift app.
"""

import os
import shutil
import subprocess
import sys
import threading
import webbrowser
from pathlib import Path

# Always run from the project root regardless of the caller's working directory.
root = Path(__file__).resolve().parent.parent
os.chdir(root)
source = Path("FrontendSource")
npm = shutil.which("npm")
if npm is None:
    sys.exit("npm was not found on PATH. Install Node.js to run the dev server.")

generate = ["swift", "run", "sd-cli", "generate", "Sources/CreateAppAssistant", "-e", "ts", "-r", "."]
if subprocess.run(generate).returncode != 0:
    sys.exit(1)
if not (source / "node_modules").is_dir() and subprocess.run([npm, "ci"], cwd=source).returncode != 0:
    sys.exit(1)

threading.Timer(1.5, webbrowser.open, ["http://localhost:5173/"]).start()
try:
    sys.exit(subprocess.run([npm, "run", "dev", "--", "--clearScreen", "false"], cwd=source).returncode)
except KeyboardInterrupt:
    pass
