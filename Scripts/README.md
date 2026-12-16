# Scripts

The scripts need Node.js with `npm`, and Python 3. Run them from anywhere: they work from the project's root.

SwiftDuet's tool, `sd-cli`, doesn't need installing: the scripts run it with `swift run sd-cli`, which is always the version of SwiftDuet that the package uses. SwiftPM builds it the first time, and again when SwiftDuet is updated.

| Script | What it does and when to use it |
|---|---|
| `BuildFrontend.py` | Compiles the frontend: generates the TypeScript of the window with `sd-cli generate`, installs the dependencies if they're missing, and builds the page with Vite from `FrontendSource` into `Sources/Frontend`. Use it after changing the frontend. |
| `HotRunFrontend.py` | Runs Vite's development server, with hot module replacement, and opens the page in the browser, where a stand-in for the application, `FrontendSource/src/bridge/mock.ts`, answers for it. Use it to work on the page alone. |
| `HotRun.py` | Runs Vite's development server and the application, built with its `HotReloadable` trait, which shows the page from that server. Use it to work on the page and the application together. |
| `Gen.py` | Runs `sd-cli generate` once, which generates the TypeScript of the window from its Swift declarations. Use it after changing them, when `HotGen.py` isn't running. |
| `HotGen.py` | Runs `sd-cli generate` with its watch option, which generates the TypeScript again whenever the window's Swift declarations change. Leave it running while you edit them. |
| `Run.py` | Runs `BuildFrontend.py`, packs `Sources/Frontend` into the cassette with `sd-cli cassette pack`, and runs the debug build, which has no bundle. Use it to try the application as it'll be distributed, with the page in a cassette. |
| `Distribute.py [profile]` | Does what `Run.py` does before running, and then runs `sd-cli bundle` on this project, into `Distributables`. Without a profile, it asks which one to use, among those of `Distribute.yaml` that this machine can build, because Swift doesn't cross-compile. |
| `Format.py` | Formats the Swift sources with `swiftformat`, as `.swiftformat` says. |

The cassette, `Sources/CreateAppAssistant/Frontend/Main.cassette`, and the compiled page aren't committed, so the application doesn't start until `Run.py` or `Distribute.py` has made them.
