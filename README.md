# Create App Assistant

The Create App Assistant makes new [SwiftDuet](https://github.com/SwiftDuet/SwiftDuet) applications. It's an application made with SwiftDuet itself, for macOS, Windows and Linux.

It describes what it makes, checks the machine, and asks six questions:

1. **Project**: the application's name, its identifier, its author, and where it goes; a folder of its own, a git repository, and Swift Argument Parser, which reads the application's command line, as in a package that `swift package init --type tool` makes.
2. **Frontend**: Vite with one of its templates, React, Vue, Svelte, Solid, Preact, Lit, Qwik or Vanilla, in TypeScript or JavaScript, or plain pages written by hand. The template's demo becomes a counter whose count lives in Swift.
3. **Pages**: loose files in the resource bundle, a cassette in the resource bundle, or a cassette linked into the executable; and hot reload, the `HotReloadable` trait, with Vite.
4. **Platforms**: macOS, Windows and Linux, how the folders for Windows and Linux carry Swift's runtime, and the application's category.
5. **Extras**: the licence, swiftformat, Visual Studio Code, and SwiftDuet's tool built into the project's `Binaries`.
6. **Review**: everything it will write and run, and the icon it draws from the name.

A map of the project lights up beside the questions with every directory and file that the answers add. Then it makes the project, as SwiftDuet's [model project organisation](Documentation/ModelProjectOrganization.md) describes it, depending on the latest version of SwiftDuet, which it reads from the tags of its repository on GitHub, and shows each step and what the programs write.

## Structure

```text
README.md
LICENSE
Package.swift
Distribute.yaml                         the profiles of sd-cli bundle, for macOS, Windows and Linux
.swift-version, .swiftformat            the version of Swift and swiftformat's options
Artwork/Icon/                           the application's icon, Icon.png
Distributables/                         where sd-cli bundle puts what it makes (not committed)
.github/workflows/Release.yml           CI: adds the Mac, Windows and Linux distributables, as zips, to each published release
.claude/skills/release-notes/           the Claude Code skill that writes the release notes, by hand, for each release
Documentation/                          the model project organisation, which the projects it makes follow
FrontendSource/                         the page's project: React, TypeScript, Vite and Fósforo VFD
Sources/CreateAppAssistant/             the application: the window, the generator of projects, and what runs the programs
Sources/CreateAppAssistant/Frontend/    Main.cassette, which sd-cli cassette packs from Sources/Frontend (not committed)
Sources/CreateAppAssistant/Starters/    the files that new projects start with: licences, pages, the counters of Vite's templates
Sources/Frontend/                       what Vite compiles from FrontendSource, which sd-cli cassette packs (not committed)
Sources/SDBundlerMailbox/               receives the identity that sd-cli bundle writes in AppIdentity.swift
Tests/CreateAppAssistantTests/
Scripts/                                see Scripts/README.md
```

Build with `Scripts/Run.py` or `Scripts/Distribute.py`: the repository doesn't have the compiled page or the cassette. `Scripts/HotRunFrontend.py` shows the page in a browser, with a stand-in for the application, and `Scripts/HotRun.py` shows it in the application, from Vite's development server.

The tests check the generator for every combination of answers; `CREATE_APP_ASSISTANT_E2E=1 swift test --filter CreationTests` also creates real projects, with git, npm and SwiftDuet from GitHub, and builds them.

The organisation follows SwiftDuet's [model project organisation](Documentation/ModelProjectOrganization.md).
