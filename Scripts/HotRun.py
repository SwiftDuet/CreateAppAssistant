#!/usr/bin/env python3
"""Start the Vite dev server and launch the app with the HotReloadable trait.

Frontend edits update live inside the native window via Vite HMR. The dev server stops
automatically when the application exits.
"""

import os
import shutil
import subprocess
import sys
import time
import urllib.request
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

server = subprocess.Popen([npm, "run", "dev", "--", "--clearScreen", "false"], cwd=source)
try:
    # Wait until the Vite dev server is accepting requests before launching the window.
    for _ in range(100):
        try:
            urllib.request.urlopen("http://localhost:5173/")
            break
        except OSError:
            time.sleep(0.1)
    else:
        sys.exit("Vite's development server failed to start.")
    # Use a separate scratch path so toggling HotReloadable doesn't invalidate regular builds.
    sys.exit(
        subprocess.run(
            ["swift", "run", "--traits", "HotReloadable", "--scratch-path", ".build/HotRun", "CreateAppAssistant"]
        ).returncode
    )
finally:
    server.terminate()
