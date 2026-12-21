extension ProjectGenerator {
    // MARK: README.md

    /// `README.md`: project overview, directory layout, and quickstart commands.
    var readme: String {
        let frontend: String
        if let template = choices.viteTemplate {
            let language = choices.typeScript ? "TypeScript" : "JavaScript"
            frontend = "The frontend uses \(choices.framework.displayName) and \(language), built with Vite from the "
                + "`\(template)` template"
        }
        else {
            frontend = "The frontend is plain HTML, CSS, and JavaScript with no build step"
        }
        let carried = switch choices.distribution {
        case .files: "and bundled as loose files in the target's resource bundle"
        case .cassette: "and packed into a `.cassette` archive in the target's resource bundle"
        case .linked: "and packed into a cassette linked directly into the executable"
        }
        var paragraphs = [
            "# \(name)",
            "\(name) is a native desktop application built with [SwiftDuet](https://github.com/SwiftDuet/SwiftDuet). "
                + "It opens a window displaying a counter backed by Swift state—use ▲ and ▼ to increment or decrement "
                + "the value. \(frontend), \(carried).",
        ]
        if choices.isHotReloadable {
            paragraphs.append(
                "Enable the `HotReloadable` package trait to load the frontend directly from Vite's dev server with "
                    + "hot module replacement: run `Scripts/HotRun.py` to launch both together."
            )
        }
        if choices.argumentParser {
            paragraphs.append(
                "Command-line flags are parsed with [Swift Argument Parser](https://github.com/apple/swift-argument-parser): "
                    + "pass `--count` to set the initial counter value, `--help` to inspect options, or `--version` "
                    + "to print the app version (for example, `swift run \(name) --count 10`)."
            )
        }
        paragraphs.append("## Structure")
        paragraphs.append("```text\n" + structure.map { entry in
            entry.note.isEmpty ? entry.path : entry.path.padding(toLength: 33, withPad: " ", startingAt: 0) + entry.note
        }.joined(separator: "\n") + "\n```")
        var running = "Launch a debug build with `Scripts/Run.py`, or package a distributable with `Scripts/Distribute.py`"
        if choices.usesVite || choices.usesCassette {
            running += " ("
                + (choices.usesVite && choices.usesCassette ? "the compiled frontend and packed cassette are"
                    : choices.usesVite ? "the compiled frontend is" : "the packed cassette is")
                + " gitignored and generated automatically by those scripts)"
        }
        running += ". "
        running += "All scripts invoke `swift run sd-cli`, so SwiftPM builds the exact version of `sd-cli` matching your "
            + "pinned SwiftDuet release with no global installation required. See `Scripts/README.md` for details."
        paragraphs.append(running)
        paragraphs.append(
            "This project follows SwiftDuet's [Model Project Organization]"
                + "(https://github.com/SwiftDuet/CreateAppAssistant/blob/main/Documentation/ModelProjectOrganization.md)."
        )
        return paragraphs.joined(separator: "\n\n") + "\n"
    }

    /// Directory layout entries rendered in `README.md`.
    private var structure: [(path: String, note: String)] {
        let platforms = [("macOS", choices.macOS), ("Windows", choices.windows), ("Linux", choices.linux)]
            .filter(\.1).map(\.0)
        var entries: [(String, String)] = [
            ("README.md", ""),
            ("LICENSE", ""),
            ("Package.swift", ""),
            ("Distribute.yaml", "sd-cli bundle profiles for " + Self.list(platforms)),
        ]
        if choices.swiftFormat {
            entries.append((".swift-version", "Target Swift version read by swiftformat"))
            entries.append((".swiftformat", "swiftformat rules"))
        }
        if choices.vsCode {
            entries.append((".vscode/", "VS Code tasks, launch configs, and settings"))
        }
        entries.append(("Artwork/Icon/", "Application icon (Icon.png)"))
        entries.append(("Distributables/", "Packaged builds written by sd-cli bundle (gitignored)"))
        entries.append(("Documentation/", ""))
        if choices.usesVite {
            let language = choices.typeScript ? "TypeScript" : "JavaScript"
            let framework = choices.framework == .vanilla ? "" : "\(choices.framework.displayName), "
            entries.append(("FrontendSource/", "Vite frontend project (\(framework)\(language))"))
        }
        entries.append(("\(swiftDirectory)/", "Swift application sources"))
        switch (choices.usesVite, choices.distribution) {
        case (true, .files):
            entries.append((
                "\(swiftDirectory)/Frontend/",
                "Compiled Vite output served by LocalPage (gitignored)"
            ))
        case (false, .files):
            entries.append((
                "\(swiftDirectory)/Frontend/",
                "Web pages and generated MainWindow.js bindings"
            ))
        case (_, .cassette):
            entries.append((
                "\(swiftDirectory)/Frontend/",
                "Main.cassette packed from Sources/Frontend (gitignored)"
            ))
        case (_, .linked):
            break
        }
        if choices.usesCassette {
            entries.append((
                "Sources/Frontend/",
                choices.usesVite
                    ? "Compiled Vite output packed into Main.cassette (gitignored)"
                    : "Web pages and generated MainWindow.js bindings packed into Main.cassette"
            ))
        }
        if choices.distribution == .linked {
            entries.append((
                "Sources/FrontendCassette/",
                "C target holding Main.cassette and its generated C wrapper (gitignored)"
            ))
        }
        entries.append((
            "Sources/SDBundlerMailbox/",
            "Receives AppIdentity.swift generated by sd-cli bundle"
        ))
        entries.append(("Tests/\(name)Tests/", ""))
        entries.append(("Scripts/", "Helper scripts (see Scripts/README.md)"))
        return entries
    }

    /// A list in English: `a`, `a and b`, `a, b and c`.
    static func list(_ items: [String]) -> String {
        switch items.count {
        case 0: "no platform"
        case 1: items[0]
        default: items.dropLast().joined(separator: ", ") + " and " + items.last!
        }
    }

    // MARK: LICENSE

    /// `LICENSE`: MIT's or Apache's licence, or a notice that all rights are reserved.
    var licence: String {
        let holder = choices.author.isEmpty ? name : choices.author
        switch choices.licence {
        case .mit:
            return """
            MIT License
            
            Copyright (c) \(year) \(holder)
            
            Permission is hereby granted, free of charge, to any person obtaining a copy
            of this software and associated documentation files (the "Software"), to deal
            in the Software without restriction, including without limitation the rights
            to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
            copies of the Software, and to permit persons to whom the Software is
            furnished to do so, subject to the following conditions:
            
            The above copyright notice and this permission notice shall be included in all
            copies or substantial portions of the Software.
            
            THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
            IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
            FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
            AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
            LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
            OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
            SOFTWARE.
            
            """
        case .apache:
            return Starters.text("Licences/Apache-2.0.txt")
        case .reserved:
            return "Copyright © \(year) \(holder). All rights reserved.\n"
        }
    }

    // MARK: Distribute.yaml

    /// `Distribute.yaml`: a virtual `Base` with the identity, and a profile for each platform.
    var distributeConfiguration: String {
        var lines: [String?] = [
            "# Packaging profiles for sd-cli bundle. Run Scripts/Distribute.py or invoke sd-cli directly:",
            "#",
        ]
        if choices.macOS {
            lines.append("#     swift run sd-cli bundle -p Mac -o Distributables      # on macOS")
        }
        if choices.windows {
            lines.append("#     swift run sd-cli bundle -p Windows -o Distributables  # on Windows")
        }
        if choices.linux {
            lines.append("#     swift run sd-cli bundle -p Linux -o Distributables    # on Linux")
        }
        lines.append("#")
        if choices.usesVite || choices.usesCassette {
            let first = choices.usesVite && choices.usesCassette
                ? "Build the frontend and pack the cassette first"
                : choices.usesVite ? "Build the frontend first" : "Pack the cassette first"
            lines.append("# \(first) (Scripts/Distribute.py handles this automatically).")
            lines.append("#")
        }
        lines += [
            "# Base is an abstract profile providing metadata inherited by every platform profile.",
            "",
            "Base:",
            "  AppID: \(Self.yamlScalar(choices.appID))",
            "  Name: \(Self.yamlScalar(name))",
            "  Version: 1.0.0",
            choices.author.isEmpty ? nil : "  Copyright: \(Self.yamlScalar("© \(year) \(choices.author)"))",
            "  # 1024x1024 master PNG icon converted automatically for each platform.",
            "  Icon: Artwork/Icon/Icon.png",
        ]
        if choices.macOS {
            let architectures = switch choices.macOSArchitecture {
            case .universal: "[arm64, x86_64]"
            case .appleSilicon: "[arm64]"
            }
            lines += [
                "",
                Text.comment(choices.macOSArchitecture == .universal
                    ? "One executable for Apple silicon and for Intel Macs."
                    : "Apple silicon only; add x86_64 to the list for a universal executable.").trimmingCharacters(in: .newlines),
                "\"Mac: Base\":",
                "  MacOSAppBundle:",
                "    Category: \(choices.category.macOS)",
                "    Architectures: \(architectures)",
            ]
        }
        if choices.windows {
            lines += ["", Self.packagingComment(choices.windowsPackaging, windows: true)]
            lines += [
                "\"Windows: Base\":",
                "  WindowsExeFolder:",
                "    Packaging: \(choices.windowsPackaging.rawValue)",
            ]
        }
        if choices.linux {
            lines += ["", Self.packagingComment(choices.linuxPackaging, windows: false)]
            lines += ["\"Linux: Base\":", "  LinuxElfFolder:", "    Packaging: \(choices.linuxPackaging.rawValue)"]
            lines.append("    Categories: [" + choices.category.linux.joined(separator: ", ") + "]")
        }
        return Text.lines(lines)
    }

    /// Comment explaining a platform profile's `Packaging` mode.
    private static func packagingComment(_ packaging: Packaging, windows: Bool) -> String {
        let text = switch packaging {
        case .system:
            "Relies on the Swift runtime libraries already installed on the target machine."
        case .copy:
            windows ? "Copies the required Swift DLLs alongside the executable." : "Copies the required Swift shared libraries alongside the executable."
        case .static:
            "Statically links the Swift runtime directly into the executable."
        case .wrappe:
            "Packs the application folder into a single self-extracting executable with wrappe (unpacks into "
                + (windows ? "the user's LocalAppData directory)." : "~/.local/share).")
        }
        return .init(Text.comment(text).dropLast())
    }

    /// A value of YAML: as it is when it can be a plain scalar, and otherwise in double quotes.
    static func yamlScalar(_ text: String) -> String {
        let plain = !text.isEmpty
            && text.allSatisfy { $0.isLetter || $0.isNumber || " ._-©,()".contains($0) }
            && !" -".contains(text.first!) && text.last != " "
        return plain ? text : Text.quoted(text)
    }

    // MARK: .gitignore

    /// The root `.gitignore`.
    var gitIgnore: String {
        Text.lines([
            "# SwiftPM build artifacts and Xcode workspace state",
            "/.build",
            "/.swiftpm",
            "Package.resolved",
            "",
            "# sd-cli bundle build cache",
            "/.bundlerBuild",
            "",
            "# Root Info.plist emitted by swift build on Windows",
            "/Info.plist",
            "",
            ".DS_Store",
        ])
    }
}
