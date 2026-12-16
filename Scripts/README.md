# Scripts

Helper scripts for building, running, and packaging Create App Assistant. All scripts automatically switch to the repository root, so you can invoke them from any working directory (for example, `python3 Scripts/Run.py`).

## Prerequisites

- **Swift 6.4** or later
- **Python 3**
- **Node.js and `npm`** (for compiling the Vite frontend)
- **`swiftformat`** (only for `Format.py`)

No global `sd-cli` installation is needed: every script runs `swift run sd-cli`, which compiles the exact version of `sd-cli` pinned by `Package.swift`. The first invocation (and the first run after updating SwiftDuet) takes a minute or two while SwiftPM builds the CLI.

## Available scripts

| Script | Purpose |
|---|---|
| `BuildFrontend.py` | Regenerates TypeScript window bindings via `sd-cli generate`, installs npm dependencies if missing, and builds `FrontendSource/` with Vite into `Sources/Frontend/`. |
| `HotRunFrontend.py` | Starts Vite's dev server with HMR and opens the UI in your browser using the mock backend (`FrontendSource/src/bridge/mock.ts`) for standalone frontend work. |
| `HotRun.py` | Starts Vite's dev server and runs the app with `--traits HotReloadable` so frontend changes reload live inside the native window. |
| `Gen.py` | Runs `sd-cli generate` once to update TypeScript bindings from Swift `@Exposed` declarations. |
| `HotGen.py` | Runs `sd-cli generate --watch` to keep TypeScript bindings updated automatically while editing Swift files. |
| `Run.py` | Runs `BuildFrontend.py`, packs `Sources/Frontend/` into `Sources/CreateAppAssistant/Frontend/Main.cassette`, and launches a debug build via `swift run`. |
| `Distribute.py [profile]` | Prepares the frontend and cassette, then runs `sd-cli bundle` into `Distributables/`. If `[profile]` is omitted, prompts you to select from the profiles in `Distribute.yaml` supported on the current OS. |
| `Format.py` | Formats `Package.swift`, `Sources/`, and `Tests/` with `swiftformat` using `.swiftformat`. |

> **Note:** Both the compiled frontend (`Sources/Frontend/`) and `Sources/CreateAppAssistant/Frontend/Main.cassette` are gitignored. Run `Scripts/Run.py` or `Scripts/Distribute.py` before invoking `swift build` or `swift run` directly.
