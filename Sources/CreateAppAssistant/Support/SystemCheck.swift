import Foundation

/// Looks at this machine and at GitHub: the programs a project needs, their versions, and SwiftDuet's latest version.
enum SystemCheck {
    /// The newest version of SwiftDuet that the assistant knows of, which a project depends on when GitHub can't be
    /// reached and no newer tool is installed.
    static let knownSwiftDuetVersion = "0.5.0"

    /// SwiftDuet's repository, whose tags are its versions.
    static let repository = "https://github.com/SwiftDuet/SwiftDuet.git"

    /// The oldest versions that work, of the programs that have one.
    private static let minimums: [ToolID: String] = [.swift: "6.4.0", .node: "20.19.0", .python: "3.8.0"]

    /// Finds the programs, their versions, and SwiftDuet's latest version, all at once.
    ///
    /// - Parameter environment: The environment, whose `PATH` has the programs.
    static func run(environment: ToolEnvironment) async -> SystemReport {
        async let latest = latestSwiftDuetVersion(environment: environment)
        async let author = gitAuthor(environment: environment)
        let found = await withTaskGroup(of: (ToolID, URL?, String?).self) { group in
            for id in ToolID.allCases {
                group.addTask { await find(id, environment: environment) }
            }
            var found: [ToolID: (URL?, String?)] = [:]
            for await (id, url, version) in group {
                found[id] = (url, version)
            }
            return found
        }
        let gitHub = await latest
        let swiftDuet = swiftDuetVersion(latest: gitHub.version, found: found)
        let tools = ToolID.allCases.map { id -> ToolReport in
            let (url, version) = found[id] ?? (nil, nil)
            guard let url else {
                return ToolReport(id: id, status: .missing)
            }
            return ToolReport(
                id: id,
                status: status(of: id, version: version, swiftDuet: swiftDuet),
                path: url.path,
                version: version
            )
        }
        return await SystemReport(
            platform: platformName,
            tools: tools,
            latestSwiftDuet: gitHub.version?.description,
            gitHubProblem: gitHub.problem,
            swiftDuetVersion: swiftDuet.description,
            suggestedLocation: suggestedLocation(),
            author: author
        )
    }

    /// `macOS`, `Windows` or `Linux`.
    static var platformName: String {
        #if os(macOS)
            "macOS"
        #elseif os(Windows)
            "Windows"
        #else
            "Linux"
        #endif
    }

    // MARK: Programs

    /// Finds a program by the names of its commands, and asks its version.
    private static func find(_ id: ToolID, environment: ToolEnvironment) async -> (ToolID, URL?, String?) {
        var candidates = id.commands.compactMap { environment.locate($0) }
        #if os(macOS)
            // Visual Studio Code puts `code` on the PATH only when asked to; the application always has it.
            if id == .vsCode {
                candidates.append(contentsOf: [
                    "/Applications/Visual Studio Code.app/Contents/Resources/app/bin/code",
                    FileManager.default.homeDirectoryForCurrentUser.path
                        + "/Applications/Visual Studio Code.app/Contents/Resources/app/bin/code",
                ].map(URL.init(fileURLWithPath:)).filter { FileManager.default.isExecutableFile(atPath: $0.path) })
            }
        #endif
        for url in candidates {
            // The Python launcher of Windows, `py`, needs to be asked for Python 3.
            let arguments = url.deletingPathExtension().lastPathComponent == "py" ? ["-3", "--version"] : ["--version"]
            let command = Command(program: url, arguments: arguments, environment: environment)
            guard let (status, output) = try? await command.capture(timeout: .seconds(20)), status == 0 else {
                // Windows's own python.exe, without Python, only opens the Store, and fails.
                continue
            }
            return (id, url, version(of: id, in: output))
        }
        return (id, candidates.first, nil)
    }

    /// The version in what a program printed with `--version`: Swift's after `Swift version`, as the driver's own
    /// version may come first (`swift-driver version: 1.168.6 Apple Swift version 6.4.2`); Visual Studio Code's on its
    /// first line, before its commit; any other's, the first.
    static func version(of id: ToolID, in output: String) -> String? {
        switch id {
        case .swift:
            guard let range = output.range(of: "Swift version ") else {
                return SemanticVersion.firstVersion(in: output)
            }
            return SemanticVersion.firstVersion(in: String(output[range.upperBound...]))
        case .vsCode:
            return SemanticVersion
                .firstVersion(in: output.split(whereSeparator: \.isNewline).first.map(String.init) ?? output)
        default:
            return SemanticVersion.firstVersion(in: output)
        }
    }

    /// Whether a program that was found is recent enough.
    private static func status(of id: ToolID, version: String?, swiftDuet: SemanticVersion) -> ToolStatus {
        guard let version, let found = SemanticVersion(padded(version)) else {
            return .ok
        }
        if id.isSwiftDuetTool {
            return found < swiftDuet ? .outdated : .ok
        }
        if let minimum = minimums[id], let minimum = SemanticVersion(minimum), found < minimum {
            return .outdated
        }
        return .ok
    }

    /// A version with three numbers, such as `6.4.0` for `6.4`.
    private static func padded(_ version: String) -> String {
        let numbers = version.split(separator: ".")
        return numbers.count >= 3 ? numbers.prefix(3).joined(separator: ".") : (numbers + ["0", "0"]).prefix(3)
            .joined(separator: ".")
    }

    // MARK: SwiftDuet

    /// The latest version of SwiftDuet, the highest of its tags on GitHub that is a release, or of all of them if none
    /// is; read with git, as SwiftPM reads them.
    static func latestSwiftDuetVersion(environment: ToolEnvironment) async
    -> (version: SemanticVersion?, problem: String?) {
        guard let git = environment.locate("git") else {
            return (nil, "git isn't installed, so GitHub can't be asked")
        }
        let command = Command(
            program: git,
            arguments: ["ls-remote", "--tags", "--refs", repository],
            environment: environment.adding(["GIT_TERMINAL_PROMPT": "0"])
        )
        do {
            let (status, output) = try await command.capture(timeout: .seconds(20))
            guard status == 0 else {
                return (
                    nil,
                    "git couldn't reach GitHub: " +
                        (output.split(whereSeparator: \.isNewline).last.map(String.init) ?? "")
                )
            }
            return (latest(amongTags: output), nil)
        }
        catch {
            return (nil, error.description)
        }
    }

    /// The highest version among the tags that `git ls-remote --tags` lists: the highest release, or the highest
    /// pre-release if there is no release.
    static func latest(amongTags listing: String) -> SemanticVersion? {
        // Each line is a hash and a reference, apart: by a tab, as git writes it, or by spaces, as the log has it.
        let versions = listing.split(whereSeparator: \.isNewline).compactMap { line -> SemanticVersion? in
            guard let reference = line.split(whereSeparator: \.isWhitespace).last,
                  reference.hasPrefix("refs/tags/") else {
                return nil
            }
            return SemanticVersion(String(reference.dropFirst("refs/tags/".count)))
        }
        return versions.filter { !$0.isPrerelease }.max() ?? versions.max()
    }

    /// The version a project depends on: the latest on GitHub, or, without GitHub, the newest of SwiftDuet's tools
    /// installed and of the version the assistant knows.
    private static func swiftDuetVersion(
        latest: SemanticVersion?,
        found: [ToolID: (URL?, String?)]
    ) -> SemanticVersion {
        if let latest {
            return latest
        }
        let installed = [ToolID.sdgen, .sdcassette, .sdbundler].compactMap { found[$0]?.1 }
            .compactMap(SemanticVersion.init)
        return (installed + [SemanticVersion(knownSwiftDuetVersion)!]).max()!
    }

    // MARK: Defaults

    /// The name in git's configuration, `user.name`, or `nil`.
    private static func gitAuthor(environment: ToolEnvironment) async -> String? {
        guard let git = environment.locate("git"),
              let (status, output) = try? await Command(
                  program: git,
                  arguments: ["config", "--get", "user.name"],
                  environment: environment
              ).capture(timeout: .seconds(5)),
              status == 0 else {
            return nil
        }
        let name = output.trimmingCharacters(in: .whitespacesAndNewlines)
        return name.isEmpty ? nil : name
    }

    /// Where developers usually keep their projects, the first of them that exists, or the home directory.
    static func suggestedLocation() -> String {
        let home = FileManager.default.homeDirectoryForCurrentUser
        for name in ["Developer", "Projects", "Code", "Source", "src", "source/repos", "Documents"] {
            var isDirectory: ObjCBool = false
            let url = home.appendingPathComponent(name, isDirectory: true)
            if FileManager.default.fileExists(atPath: url.path, isDirectory: &isDirectory), isDirectory.boolValue {
                return url.path
            }
        }
        return home.path
    }
}
