extension ProjectGenerator {
    // MARK: README.md

    /// `README.md`: what the project is, its structure, and how to run it.
    var readme: String {
        let frontend: String
        if let template = choices.viteTemplate {
            let language = choices.typeScript ? "TypeScript" : "JavaScript"
            frontend = "Its frontend is in \(choices.framework.displayName) and \(language), compiled with Vite from Vite's "
                + "`\(template)` template"
        }
        else {
            frontend = "Its frontend is plain HTML and JavaScript, with no build step"
        }
        let carried = switch choices.distribution {
        case .files: "carried as loose files in the application's resource bundle"
        case .cassette: "carried in a cassette, a file in the application's resource bundle"
        case .linked: "carried in a cassette linked statically into the executable"
        }
        // Markdown's paragraphs stay on one line each, as the samples' are.
        var paragraphs = [
            "# \(name)",
            "\(name) is an application made with [SwiftDuet](https://github.com/SwiftDuet/SwiftDuet): a window with a "
                + "counter whose count lives in Swift, which its page shows and changes with ▲ and ▼. \(frontend), "
                + "\(carried).",
        ]
        if choices.isHotReloadable {
            paragraphs.append(
                "With its `HotReloadable` trait, it shows the frontend from Vite's development server instead, with hot "
                    + "module replacement: `Scripts/HotRun.py` starts both."
            )
        }
        if choices.argumentParser {
            paragraphs.append(
                "It reads its command line with [Swift Argument Parser](https://github.com/apple/swift-argument-parser), "
                    + "as a package that `swift package init --type tool` makes does: `--count` gives the count that the "
                    + "counter starts at, `--help` describes the options, and `--version` prints the version. Try "
                    + "`swift run \(name) --count 10`."
            )
        }
        paragraphs.append("## Structure")
        paragraphs.append("```text\n" + structure.map { entry in
            entry.note.isEmpty ? entry.path : entry.path.padding(toLength: 33, withPad: " ", startingAt: 0) + entry.note
        }.joined(separator: "\n") + "\n```")
        var running = "Run it with `Scripts/Run.py`, and make its distributables with `Scripts/Distribute.py`"
        if choices.usesVite || choices.usesCassette {
            running += ": the repository doesn't have "
                + (choices.usesVite && choices.usesCassette ? "the compiled pages or the cassette"
                    : choices.usesVite ? "the compiled pages" : "the cassette")
                + ", which they make"
        }
        running += ". "
        running += choices.installsTools
            ? "The scripts need SwiftDuet's tool, `sd-cli`, which `Scripts/InstallTools.py` builds into `Binaries`, "
            + "where they look for it first, and then on the `PATH`."
            : "The scripts need SwiftDuet's tool, `sd-cli`, on the `PATH`."
        running += " See `Scripts/README.md`."
        paragraphs.append(running)
        paragraphs.append(
            "The organisation follows SwiftDuet's [model project organisation]"
                + "(https://github.com/SwiftDuet/CreateAppAssistant/blob/main/Documentation/ModelProjectOrganization.md)."
        )
        return paragraphs.joined(separator: "\n\n") + "\n"
    }

    /// The entries of the structure in `README.md`: a path, and what it is.
    private var structure: [(path: String, note: String)] {
        let platforms = [("macOS", choices.macOS), ("Windows", choices.windows), ("Linux", choices.linux)]
            .filter(\.1).map(\.0)
        var entries: [(String, String)] = [
            ("README.md", ""),
            ("LICENSE", ""),
            ("Package.swift", ""),
            ("Distribute.yaml", "the profiles of sd-cli bundle, for " + Self.list(platforms)),
        ]
        if choices.swiftFormat {
            entries.append((".swift-version", "the version of Swift, which swiftformat reads"))
            entries.append((".swiftformat", "swiftformat's options"))
        }
        if choices.vsCode {
            entries.append((".vscode/", "Visual Studio Code's tasks, debugging and settings"))
        }
        entries.append(("Artwork/Icon/", "the application's icon, Icon.png"))
        if choices.installsTools {
            entries.append((
                "Binaries/",
                "sd-cli, which Scripts/InstallTools.py builds (not committed)"
            ))
        }
        entries.append(("Distributables/", "where sd-cli bundle puts what it makes (not committed)"))
        entries.append(("Documentation/", ""))
        if choices.usesVite {
            let language = choices.typeScript ? "TypeScript" : "JavaScript"
            let framework = choices.framework == .vanilla ? "" : "\(choices.framework.displayName), "
            entries.append(("FrontendSource/", "the frontend's project: \(framework)\(language) and Vite"))
        }
        entries.append(("\(swiftDirectory)/", "the application"))
        switch (choices.usesVite, choices.distribution) {
        case (true, .files):
            entries.append((
                "\(swiftDirectory)/Frontend/",
                "the pages that Vite compiles from FrontendSource (not committed)"
            ))
        case (false, .files):
            entries.append((
                "\(swiftDirectory)/Frontend/",
                "the pages, and the JavaScript that sd-cli generate generates for the window"
            ))
        case (_, .cassette):
            entries.append((
                "\(swiftDirectory)/Frontend/",
                "Main.cassette, which sd-cli cassette packs from Sources/Frontend (not committed)"
            ))
        case (_, .linked):
            break
        }
        if choices.usesCassette {
            entries.append((
                "Sources/Frontend/",
                choices.usesVite
                    ? "the pages that Vite compiles from FrontendSource, which sd-cli cassette packs (not committed)"
                    : "the pages, which sd-cli cassette packs, and the JavaScript that sd-cli generate generates for the window"
            ))
        }
        if choices.distribution == .linked {
            entries.append((
                "Sources/FrontendCassette/",
                "the cassette target: the cassette and the C file that embeds it (not committed)"
            ))
        }
        entries.append((
            "Sources/SDBundlerMailbox/",
            "receives the identity that sd-cli bundle writes in AppIdentity.swift"
        ))
        entries.append(("Tests/\(name)Tests/", ""))
        entries.append(("Scripts/", "see Scripts/README.md"))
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
            "# The profiles of sd-cli bundle, which makes \(name)'s distributables, with Scripts/Distribute.py or with:",
            "#",
        ]
        if choices.macOS {
            lines.append("#     sd-cli bundle -p Mac -o Distributables      # on macOS")
        }
        if choices.windows {
            lines.append("#     sd-cli bundle -p Windows -o Distributables  # on Windows")
        }
        if choices.linux {
            lines.append("#     sd-cli bundle -p Linux -o Distributables    # on Linux")
        }
        lines.append("#")
        if choices.usesVite || choices.usesCassette {
            let first = choices.usesVite && choices.usesCassette
                ? "The pages must be compiled and packed into the cassette first"
                : choices.usesVite ? "The pages must be compiled first" : "The pages must be packed into the cassette first"
            lines.append("# \(first), which Scripts/Distribute.py does.")
            lines.append("#")
        }
        lines += [
            "# Base is virtual: it has no format, and only gives the others what they share.",
            "",
            "Base:",
            "  AppID: \(Self.yamlScalar(choices.appID))",
            "  Name: \(Self.yamlScalar(name))",
            "  Version: 1.0.0",
            choices.author.isEmpty ? nil : "  Copyright: \(Self.yamlScalar("© \(year) \(choices.author)"))",
            "  # A PNG of 1024 by 1024 pixels, from which each format makes its icon.",
            "  Icon: Artwork/Icon/Icon.png",
        ]
        if choices.macOS {
            lines += ["", "\"Mac: Base\":", "  MacOSAppBundle:", "    Category: \(choices.category.macOS)"]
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

    /// The comment that explains a profile's `Packaging`, without its line end.
    private static func packagingComment(_ packaging: Packaging, windows: Bool) -> String {
        let text = switch packaging {
        case .system:
            "Swift's runtime isn't in the folder: the system that runs the application must have it."
        case .copy:
            windows ? "Swift's DLLs copied beside the executable." : "Swift's shared libraries copied beside the executable."
        case .static:
            "Swift's runtime linked into the executable, instead of copied beside it."
        case .wrappe:
            "The folder of Packaging: copy packed into one executable with wrappe, which unpacks it into "
                + (windows ? "the user's local application data." : "~/.local/share.")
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

    /// The root's `.gitignore`.
    var gitIgnore: String {
        Text.lines([
            "# SwiftPM's build, and the state that Xcode keeps for the package",
            "/.build",
            "/.swiftpm",
            "Package.resolved",
            "",
            "# sd-cli bundle's build, beside SwiftPM's",
            "/.bundlerBuild",
            "",
            choices.installsTools ? "# SwiftDuet's tools, which Scripts/InstallTools.py builds" : nil,
            choices.installsTools ? "/Binaries" : nil,
            choices.installsTools ? "" : nil,
            "# Written by swift-build on Windows beside the package, besides the one in the resource bundle",
            "/Info.plist",
            "",
            ".DS_Store",
        ])
    }
}
