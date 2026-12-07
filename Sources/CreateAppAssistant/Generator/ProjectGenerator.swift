import Foundation

/// A file that the assistant writes into a new project.
struct GeneratedFile: Equatable, Sendable {
    /// The path, relative to the project's directory, with `/`.
    var path: String
    var contents: Data
    /// Whether it's a script that runs by itself, which gets the permission to on macOS and Linux.
    var isExecutable = false

    /// A text file, in UTF-8.
    init(_ path: String, _ text: String, isExecutable: Bool = false) {
        self.path = path
        contents = Data(text.utf8)
        self.isExecutable = isExecutable
    }

    /// A file of bytes.
    init(_ path: String, data: Data) {
        self.path = path
        contents = data
    }
}

/// The project that a set of choices makes: its files, where its pages go, and the commands that set it up.
///
/// It only computes: ``ProjectCreator`` writes the files and runs the commands. The files of the frontend's project,
/// with Vite, are made by Vite's own template, and then partly replaced (``viteStarterFiles()``).
struct ProjectGenerator: Sendable {
    let choices: Choices
    /// The version of SwiftDuet that the project depends on, from: this one.
    let swiftDuetVersion: String
    /// The year of the copyright notices.
    let year: Int
    /// The application's icon, a PNG of 1024 by 1024 pixels, or `nil` for none.
    let icon: Data?

    init(choices: Choices, swiftDuetVersion: String, year: Int, icon: Data? = nil) {
        self.choices = choices
        self.swiftDuetVersion = swiftDuetVersion
        self.year = year
        self.icon = icon
    }

    // MARK: Names and places

    /// The application's name, which names the package, its executable product and its module.
    var name: String {
        choices.name
    }

    /// The project's directory: in the location, or a new directory inside it named after the application. A location
    /// that isn't absolute, which ``TargetInspector`` refuses, is taken from the root of the file system.
    var root: URL {
        let location = choices.locationURL ?? URL(fileURLWithPath: "/" + choices.location, isDirectory: true)
        return choices.createsFolder ? location.appendingPathComponent(name, isDirectory: true) : location
    }

    /// The directory of the application's Swift, relative to the root.
    var swiftDirectory: String {
        "Sources/\(name)"
    }

    /// Where the pages are, relative to the root: what Vite compiles, or the pages written by hand. In the resource
    /// bundle for loose files; in `Sources/Frontend`, outside the application's target, for a cassette.
    var pagesDirectory: String {
        choices.usesCassette ? "Sources/Frontend" : "\(swiftDirectory)/Frontend"
    }

    /// The cassette that `sdcassette` packs, relative to the root, or `nil` without one.
    var cassettePath: String? {
        switch choices.distribution {
        case .files: nil
        case .cassette: "\(swiftDirectory)/Frontend/Main.cassette"
        case .linked: "Sources/FrontendCassette/Main.cassette"
        }
    }

    /// The path of `@Exposed`, where sdgen writes the window's code for the page: relative to the emit root, the
    /// project's directory, when it starts with `/`, and otherwise to the Swift file.
    var exposedPath: String {
        if choices.usesVite {
            return "/FrontendSource/src/bridge/MainWindow.\(choices.emitsTypeScript ? "ts" : "js")"
        }
        return choices.usesCassette ? "/Sources/Frontend/MainWindow.js" : "Frontend/MainWindow.js"
    }

    /// The file that sdgen writes, relative to the root.
    var bridgePath: String {
        exposedPath.hasPrefix("/") ? String(exposedPath.dropFirst()) : "\(swiftDirectory)/\(exposedPath)"
    }

    /// The arguments of sdgen, run from the project's directory.
    var sdgenArguments: [String] {
        var arguments = [swiftDirectory, "-e", choices.emitsTypeScript ? "ts" : "js"]
        if exposedPath.hasPrefix("/") {
            arguments += ["-r", "."]
        }
        return arguments
    }

    /// The arguments of `sdcassette` that pack the pages into the cassette, or `nil` without one.
    var packArguments: [String]? {
        guard let cassettePath else {
            return nil
        }
        var arguments = ["pack", "Sources/Frontend", "--output", cassettePath]
        if choices.distribution == .linked {
            arguments += ["--c-source", "--name", "Main"]
        }
        return arguments
    }

    /// The name of the frontend's npm package, such as `my-app-frontend`.
    var npmPackageName: String {
        var words: [String] = []
        var current = ""
        let characters = Array(name)
        for (index, character) in characters.enumerated() {
            let startsWord = character.isUppercase && index > 0
                && (characters[index - 1].isLowercase || characters[index - 1].isNumber
                    || (index + 1 < characters.count && characters[index + 1].isLowercase))
            if startsWord || character == "_" {
                if !current.isEmpty {
                    words.append(current)
                }
                current = ""
            }
            if character != "_" {
                current.append(character)
            }
        }
        if !current.isEmpty {
            words.append(current)
        }
        return (words.map { $0.lowercased() } + ["frontend"]).joined(separator: "-")
    }

    /// The profiles of `Distribute.yaml` that make a distributable, in order: `Mac`, `Windows` and `Linux`.
    var profiles: [String] {
        (choices.macOS ? ["Mac"] : []) + (choices.windows ? ["Windows"] : []) + (choices.linux ? ["Linux"] : [])
    }

    // MARK: The files

    /// Every file that the assistant writes itself, sorted by path. The frontend's project, with Vite, isn't among
    /// them: Vite's template makes it, and ``viteStarterFiles()`` replaces its demo.
    func files() -> [GeneratedFile] {
        var files: [GeneratedFile] = [
            GeneratedFile("README.md", readme),
            GeneratedFile("LICENSE", licence),
            GeneratedFile("Package.swift", packageManifest),
            GeneratedFile("Distribute.yaml", distributeConfiguration),
            GeneratedFile(".gitignore", gitIgnore),
            GeneratedFile("Artwork/.gitignore", Self.keepsDirectory),
            GeneratedFile("Documentation/.gitignore", Self.keepsDirectory),
            GeneratedFile(
                "Distributables/.gitignore",
                """
                # Written by sdbundler, as Distribute.yaml says. Ignores everything, so that the directory stays empty.
                *
                !.gitignore
                
                """
            ),
            GeneratedFile("Sources/SDBundlerMailbox/AppIdentity.swift", appIdentity),
            GeneratedFile("\(swiftDirectory)/App.swift", appSource),
            GeneratedFile("\(swiftDirectory)/MainWindow.swift", windowSource),
            GeneratedFile("\(swiftDirectory)/Counter.swift", counterSource),
            GeneratedFile("Tests/\(name)Tests/CounterTests.swift", testsSource),
        ]
        if let icon {
            files.append(GeneratedFile("Artwork/Icon/Icon.png", data: icon))
        }
        files += scripts()
        files += frontendFiles()
        if choices.swiftFormat {
            files.append(GeneratedFile(".swift-version", "6.4\n"))
            files.append(GeneratedFile(".swiftformat", Starters.text("SwiftFormat.txt")))
        }
        if choices.vsCode {
            files += vsCodeFiles()
        }
        return files.sorted { $0.path < $1.path }
    }

    /// The files of the frontend outside `FrontendSource`: the pages written by hand, without Vite, and the
    /// `.gitignore` files of the directories that receive what is compiled or packed.
    private func frontendFiles() -> [GeneratedFile] {
        var files: [GeneratedFile] = []
        if choices.usesVite {
            let destination = choices.usesCassette
                ? "which Scripts/Run.py packs into the cassette"
                : "which the Swift package copies into its resources"
            let comment = Text.comment(
                "What Vite compiles from FrontendSource, \(destination). Ignores everything, so that the directory "
                    + "stays empty."
            )
            files.append(GeneratedFile("\(pagesDirectory)/.gitignore", comment + "*\n!.gitignore\n"))
        }
        else {
            for page in ["index.html", "main.js", "style.css"] {
                files.append(GeneratedFile("\(pagesDirectory)/\(page)", Starters.text("Plain/\(page)", for: self)))
            }
        }
        switch choices.distribution {
        case .files:
            break
        case .cassette:
            files.append(GeneratedFile(
                "\(swiftDirectory)/Frontend/.gitignore",
                """
                # The cassette, Main.cassette, which Scripts/Run.py packs from Sources/Frontend. It isn't committed.
                *.cassette
                
                """
            ))
        case .linked:
            files.append(GeneratedFile(
                "Sources/FrontendCassette/.gitignore",
                """
                # What sdcassette generates: the cassette and the C file that embeds it. Neither is committed.
                *.cassette
                *.cassette.c
                
                """
            ))
            files.append(GeneratedFile(
                "Sources/FrontendCassette/include/FrontendCassette.h",
                "// SwiftPM needs this directory in a C target; the cassettes need no headers.\n"
            ))
        }
        return files
    }

    /// The files that replace the demo of Vite's template: the page, its entry, the counter and its style, relative to
    /// the root, in `FrontendSource`.
    func viteStarterFiles() -> [GeneratedFile] {
        guard let template = choices.viteTemplate else {
            return []
        }
        var files = Starters.files(in: "Vite/\(template)", for: self).map {
            GeneratedFile("FrontendSource/\($0.path)", data: $0.contents)
        }
        files.append(GeneratedFile("FrontendSource/src/style.css", Starters.text("Vite/style.css", for: self)))
        return files.sorted { $0.path < $1.path }
    }

    /// The text of a `.gitignore` that only keeps its directory in the repository.
    static let keepsDirectory = "# Keeps the directory in the repository. Add what is generated into it.\n"

    // MARK: The plan

    /// What creating the project does: every file that will be there, and the commands, for the page to show.
    ///
    /// - Parameter platform: The platform the commands run on, which names the executables of `Binaries`.
    func plan(executableSuffix: String = Self.executableSuffix) -> Plan {
        // The icon is drawn by the page only when the project is created, but it's always there.
        var paths = Set(files().map(\.path) + ["Artwork/Icon/Icon.png"])
        var commands: [String] = []
        if choices.initialisesGit {
            paths.insert(".git/HEAD")
            commands.append("git init")
        }
        if let template = choices.viteTemplate {
            paths.formUnion(viteStarterFiles().map(\.path))
            paths.formUnion([
                "FrontendSource/.gitignore",
                "FrontendSource/index.html",
                "FrontendSource/package.json",
                "FrontendSource/package-lock.json",
                "FrontendSource/vite.config.\(choices.typeScript ? "ts" : "js")",
            ])
            if choices.typeScript {
                paths.insert("FrontendSource/tsconfig.json")
            }
            commands.append(
                "npm exec --yes -- create-vite@latest FrontendSource --template \(template) --no-interactive"
            )
            commands.append("npm install   (in FrontendSource)")
        }
        commands.append("swift package resolve")
        if choices.installsTools {
            for tool in ["sdgen", "sdcassette", "sdbundler"] {
                paths.insert("Binaries/\(tool)\(executableSuffix)")
                commands.append("swift build -c release --product \(tool)")
            }
            commands.append("copy sdgen, sdcassette and sdbundler into Binaries")
        }
        paths.insert(bridgePath)
        commands.append((["sdgen"] + sdgenArguments).joined(separator: " "))
        return Plan(
            root: root.path,
            files: paths.sorted(),
            commands: commands,
            swiftDuetVersion: swiftDuetVersion
        )
    }

    /// What ends the name of an executable on this platform: `.exe` on Windows, nothing elsewhere.
    static var executableSuffix: String {
        #if os(Windows)
            ".exe"
        #else
            ""
        #endif
    }
}
