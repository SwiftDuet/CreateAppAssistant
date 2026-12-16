#!/usr/bin/env python3
"""Build the frontend, pack Main.cassette, and package a distributable with sd-cli bundle.

    Distribute.py [profile]

If no profile is specified, prompts you to choose among the profiles in Distribute.yaml
that can be built on the current OS (Swift does not cross-compile).
"""

import os
import platform
import re
import subprocess
import sys
from pathlib import Path

# Always run from the project root regardless of the caller's working directory.
root = Path(__file__).resolve().parent.parent
os.chdir(root)
pack = [
    "swift", "run", "sd-cli", "cassette", "pack", "Sources/Frontend",
    "--output", "Sources/CreateAppAssistant/Frontend/Main.cassette",
]  # fmt: skip
formats = {"MacOSAppBundle": "Darwin", "WindowsExeFolder": "Windows", "LinuxElfFolder": "Linux"}


def read_profiles():
    """Parse profiles from Distribute.yaml as name -> (parent_names, declared_formats)."""
    profiles = {}
    current = None
    for line in (root / "Distribute.yaml").read_text().splitlines():
        header = re.match(r'^(?:"([^"]+)"|([^\s#"][^:]*)):\s*$', line)
        if header:
            name, _, parents = (header.group(1) or header.group(2)).partition(":")
            current = name.strip()
            profiles[current] = ([p.strip() for p in parents.split(",") if p.strip()], set())
        elif current:
            key = re.match(r"^\s+(\w+):", line)
            if key and key.group(1) in formats:
                profiles[current][1].add(key.group(1))
    return profiles


def platforms_of(name, profiles):
    """Return the set of OS names targeted by a profile, including inherited profiles."""
    parents, own = profiles[name]
    found = {formats[f] for f in own}
    for parent in parents:
        found |= platforms_of(parent, profiles)
    return found


profiles = read_profiles()
buildable = [n for n in profiles if platform.system() in platforms_of(n, profiles)]

if len(sys.argv) > 1:
    profile = sys.argv[1]
elif not buildable:
    sys.exit(f"No profile in Distribute.yaml targets {platform.system()}.")
else:
    for number, name in enumerate(buildable, 1):
        print(f"{number}. {name}")
    answer = input("Profile: ").strip()
    profile = buildable[int(answer) - 1] if answer.isdigit() and 0 < int(answer) <= len(buildable) else answer

for command in (
    [sys.executable, "Scripts/BuildFrontend.py"],
    pack,
):
    if subprocess.run(command, cwd=root).returncode != 0:
        sys.exit(1)
bundle = ["swift", "run", "sd-cli", "bundle", "-p", profile, "-o", "Distributables", "--force"]
sys.exit(subprocess.run(bundle, cwd=root).returncode)
