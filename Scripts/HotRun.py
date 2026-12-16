#!/usr/bin/env python3
"""Runs Vite's development server and the application, built with its HotReloadable trait, which shows the page from
that server: the page updates as it's edited, with Vite's hot module replacement. The server stops when the application
quits.
"""

import os
import shutil
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

# The scripts work from the project's root, wherever they're started from.
root = Path(__file__).resolve().parent.parent
os.chdir(root)
source = Path("FrontendSource")
npm = shutil.which("npm")
if npm is None:
    sys.exit("npm isn't on the PATH: install Node.js, which has it.")

generate = ["swift", "run", "sd-cli", "generate", "Sources/CreateAppAssistant", "-e", "ts", "-r", "."]
if subprocess.run(generate).returncode != 0:
    sys.exit(1)
if not (source / "node_modules").is_dir() and subprocess.run([npm, "ci"], cwd=source).returncode != 0:
    sys.exit(1)

server = subprocess.Popen([npm, "run", "dev", "--", "--clearScreen", "false"], cwd=source)
try:
    # The window loads the page as soon as it opens, so the server must answer first.
    for _ in range(100):
        try:
            urllib.request.urlopen("http://localhost:5173/")
            break
        except OSError:
            time.sleep(0.1)
    else:
        sys.exit("Vite's development server didn't start.")
    # A build directory of its own, so that the trait doesn't make the everyday build start again.
    sys.exit(
        subprocess.run(
            ["swift", "run", "--traits", "HotReloadable", "--scratch-path", ".build/HotRun", "CreateAppAssistant"]
        ).returncode
    )
finally:
    server.terminate()
