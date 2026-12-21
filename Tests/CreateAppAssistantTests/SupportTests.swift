@testable import CreateAppAssistant
import Foundation
import Testing

struct SemanticVersionTests {
    @Test func readsVersions() {
        #expect(SemanticVersion("1.2.3")?.description == "1.2.3")
        #expect(SemanticVersion("v0.0.2")?.description == "0.0.2")
        #expect(SemanticVersion("1.0.0-beta.1+build.5")?.description == "1.0.0-beta.1")
        #expect(SemanticVersion("1.2") == nil)
        #expect(SemanticVersion("1.2.x") == nil)
        #expect(SemanticVersion("release") == nil)
    }

    @Test func comparesAsSemanticVersioningSays() throws {
        let order = [
            "0.0.1",
            "0.0.2",
            "0.1.0-alpha",
            "0.1.0-alpha.1",
            "0.1.0-alpha.beta",
            "0.1.0-beta.2",
            "0.1.0-beta.11",
            "0.1.0",
            "1.0.0",
            "10.0.0",
        ]
        let versions = try order.map { try #require(SemanticVersion($0)) }
        #expect(versions == versions.sorted())
        #expect(versions.shuffled().sorted() == versions)
    }

    @Test func findsTheVersionThatToolsPrint() {
        #expect(SemanticVersion
            .firstVersion(in: "Apple Swift version 6.4.2 (swiftlang-6.4.2.1.9 clang-2100)") == "6.4.2")
        #expect(SemanticVersion.firstVersion(in: "git version 2.50.1 (Apple Git-155)") == "2.50.1")
        #expect(SemanticVersion.firstVersion(in: "v26.14.0") == "26.14.0")
        #expect(SemanticVersion.firstVersion(in: "Python 3.13.5") == "3.13.5")
        #expect(SemanticVersion.firstVersion(in: "0.0.2\n") == "0.0.2")
        #expect(SemanticVersion.firstVersion(in: "no version here 42") == nil)
        let swift = "swift-driver version: 1.168.6 Apple Swift version 6.4.2 (swiftlang-6.4.2.1.9 clang-2100.4.1.1)"
        #expect(SystemCheck.version(of: .swift, in: swift) == "6.4.2")
        #expect(SystemCheck.version(of: .swift, in: "Swift version 6.4.1 (swift-6.4.1-RELEASE)") == "6.4.1")
        #expect(SystemCheck.version(of: .vsCode, in: "1.149.0\n0f1d2c3b4a\narm64") == "1.149.0")
    }

    @Test func choosesTheLatestReleaseAmongTags() {
        let listing = """
        06486192dac11af2da25d633b6686b69fcd789df\trefs/tags/0.0.1
        d68465114b3c77723ee46c42d372b9c533994df3\trefs/tags/0.0.2
        aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa\trefs/tags/0.1.0-beta.1
        bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb\trefs/tags/not-a-version
        """
        #expect(SystemCheck.latest(amongTags: listing)?.description == "0.0.2")
        // As Command.capture gives it: each line cleaned by LineReader, with its tab turned into spaces.
        let captured = listing.split(separator: "\n").map { LineReader.clean(String($0)) }.joined(separator: "\n")
        #expect(SystemCheck.latest(amongTags: captured)?.description == "0.0.2")
        #expect(SystemCheck.latest(amongTags: "x\trefs/tags/1.0.0-rc.1")?.description == "1.0.0-rc.1")
        #expect(SystemCheck.latest(amongTags: "") == nil)
    }
}

struct TargetInspectorTests {
    @Test func acceptsNamesThatCanBeModules() {
        for name in ["MyApp", "Clicker", "App2", "my_app", "A", "counter", "Windows"] {
            #expect(TargetInspector.isValidName(name), "\(name)")
        }
        for name in ["", "2App", "My App", "my-app", "Ação", "_App", "Frontend", "SwiftDuet", "Tests"] {
            #expect(!TargetInspector.isValidName(name), "\(name)")
        }
    }

    @Test func refusesTheNamesOfDirectoriesAndModulesWhateverTheCase() {
        for name in ["frontend", "FRONTENDSOURCE", "sdbundlermailbox", "swiftduet", "sources"] {
            #expect(!TargetInspector.isValidName(name), "\(name)")
        }
    }

    @Test func refusesTheNamesOfTypesThatTheProjectDeclaresOrUses() {
        for name in ["Counter", "MainWindow", "AppDelegate", "AppIdentity", "Window", "Desktop", "Page", "Test"] {
            #expect(!TargetInspector.isValidName(name), "\(name)")
        }
    }

    @Test func tellsWhatIsAtThePlace() throws {
        let directory = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: directory) }
        #expect(TargetInspector.state(of: directory) == .new)
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        #expect(TargetInspector.state(of: directory) == .empty)
        try Data().write(to: directory.appendingPathComponent(".DS_Store"))
        #expect(TargetInspector.state(of: directory) == .empty)
        try Data().write(to: directory.appendingPathComponent("README.md"))
        #expect(TargetInspector.state(of: directory) == .occupied)
        #expect(TargetInspector.state(of: directory.appendingPathComponent("README.md")) == .file)
    }

    @Test func takesOnlyAbsoluteLocations() {
        let home = FileManager.default.homeDirectoryForCurrentUser.standardizedFileURL.path
        let tilde = TargetInspector.inspect(choices { $0.location = "~" })
        #expect(URL(fileURLWithPath: tilde.path).deletingLastPathComponent().standardizedFileURL.path == home)
        #expect(generator(choices { $0.location = "~/Projects" }).root.path == home + "/Projects/MyApp")
        #expect(TargetInspector.inspect(choices { $0.location = "Developer" }).state == .noLocation)
        #expect(TargetInspector.inspect(choices { $0.location = "  " }).state == .noLocation)
        #expect(TargetInspector.inspect(choices {
            $0.location = "Developer"
            $0.name = "2App"
        }).state == .invalidName)
    }

    @Test func findsTheRepository() throws {
        let directory = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: directory) }
        try FileManager.default.createDirectory(
            at: directory.appendingPathComponent(".git"),
            withIntermediateDirectories: true
        )
        let inside = directory.appendingPathComponent("Apps/MyApp")
        #expect(TargetInspector.repository(containing: inside)?.path == directory.standardizedFileURL.path)
    }
}

struct LineReaderTests {
    @Test func removesColoursAndControls() {
        #expect(LineReader.clean("\u{1B}[1;32mBuild complete!\u{1B}[0m") == "Build complete!")
        #expect(LineReader.clean("\u{1B}]8;;https://example.com\u{07}link\u{1B}]8;;\u{07}") == "link")
        #expect(LineReader.clean("a\tb") == "a    b")
    }

    @Test func cutsLinesAtEveryEnd() {
        final class Lines: @unchecked Sendable {
            var all: [String] = []
        }
        let lines = Lines()
        let reader = LineReader { lines.all.append($0) }
        reader.append(Data("one\r\ntwo\n[1/3]\r[2/3]\r[3".utf8))
        reader.append(Data("/3]\n\n  \nlast".utf8))
        reader.finish()
        #expect(lines.all == ["one", "two", "[1/3]", "[2/3]", "[3/3]", "last"])
    }
}

struct CommandTests {
    private let environment = ToolEnvironment(variables: ProcessInfo.processInfo.environment)

    /// A shell script's command: the shell and its arguments, which run `script`.
    private func shell(_ script: String, directory: URL? = nil) -> Command {
        #if os(Windows)
            let root = ProcessInfo.processInfo.environment["SystemRoot"] ?? "C:\\Windows"
            return Command(
                program: URL(fileURLWithPath: root + "\\System32\\cmd.exe"),
                arguments: ["/c", script],
                directory: directory,
                environment: environment
            )
        #else
            return Command(
                program: URL(fileURLWithPath: "/bin/sh"),
                arguments: ["-c", script],
                directory: directory,
                environment: environment
            )
        #endif
    }

    private func lines(of command: Command) async throws -> (status: Int32, lines: [String]) {
        let result = try await command.capture()
        return (result.status, result.output.split(separator: "\n").map(String.init))
    }

    @Test func returnsWhatTheProgramWritesAndItsStatus() async throws {
        let result = try await lines(of: shell("echo one && echo two 1>&2 && exit 3"))
        #expect(result.status == 3)
        #expect(result.lines.map { $0.trimmingCharacters(in: .whitespaces) } == ["one", "two"])
    }

    @Test func runsInTheDirectory() async throws {
        let directory = FileManager.default.temporaryDirectory.appendingPathComponent("A Directory \(UUID().uuidString)")
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        defer { try? FileManager.default.removeItem(at: directory) }
        #if os(Windows)
            let result = try await lines(of: shell("cd", directory: directory))
        #else
            let result = try await lines(of: shell("pwd", directory: directory))
        #endif
        #expect(result.lines.last.map { URL(fileURLWithPath: $0).lastPathComponent } == directory.lastPathComponent)
    }

    @Test func tellsWhenTheProgramDoesNotExist() async {
        let command = Command(
            program: FileManager.default.temporaryDirectory.appendingPathComponent("no-such-program-\(UUID().uuidString)"),
            arguments: [],
            environment: environment
        )
        await #expect(throws: CommandError.self) { try await command.run { _ in } }
    }

    #if os(Windows)
        @Test func quotesArgumentsAsWindowsReadsThem() {
            #expect(LaunchedProcess.quoted("plain") == "plain")
            #expect(LaunchedProcess.quoted("") == "\"\"")
            #expect(LaunchedProcess.quoted("a b") == "\"a b\"")
            #expect(LaunchedProcess.quoted(#"say "hi""#) == #""say \"hi\"""#)
            #expect(LaunchedProcess.quoted(#"C:\a b\"#) == #""C:\a b\\""#)
        }

        @Test func runsAScriptOfTheCommandInterpreterWithArguments() async throws {
            let directory = FileManager.default.temporaryDirectory.appendingPathComponent("A Directory \(UUID().uuidString)")
            try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
            defer { try? FileManager.default.removeItem(at: directory) }
            let script = directory.appendingPathComponent("tool.cmd")
            try "@echo off\r\necho got %1 %2\r\nexit /b 4\r\n".write(to: script, atomically: false, encoding: .utf8)
            let command = Command(program: script, arguments: ["first", "second"], environment: environment)
            let result = try await lines(of: command)
            #expect(result.status == 4)
            #expect(result.lines == ["got first second"])
        }

        /// The assistant has no console, so Windows gives a console program one with a window, unless it's started
        /// as the assistant does: its console, if it has one, has no window.
        @Test func startsConsoleProgramsWithoutAWindow() async throws {
            let script = """
            Add-Type -Namespace Native -Name Console -MemberDefinition '[DllImport("kernel32.dll")] public static extern System.IntPtr GetConsoleWindow();'; \
            "window=" + [Native.Console]::GetConsoleWindow().ToInt64()
            """
            let root = ProcessInfo.processInfo.environment["SystemRoot"] ?? "C:\\Windows"
            let command = Command(
                program: URL(fileURLWithPath: root + "\\System32\\WindowsPowerShell\\v1.0\\powershell.exe"),
                arguments: ["-NoProfile", "-NonInteractive", "-Command", script],
                environment: environment
            )
            let result = try await command.capture(timeout: .seconds(60))
            #expect(result.output.split(separator: "\n").last.map { $0.trimmingCharacters(in: .whitespacesAndNewlines) } == "window=0")
        }
    #endif
}

struct JSONTextTests {
    @Test func writesJSONThatParses() throws {
        let value = JSONText.object([
            ("b", .string("first \"quoted\" \\ back")),
            ("a", .array([.string("x"), .bool(true), .object([])])),
            ("c", .array([])),
        ])
        let text = value.text
        #expect(text.hasPrefix("{\n  \"b\""))
        let parsed = try #require(try JSONSerialization.jsonObject(with: Data(text.utf8)) as? [String: Any])
        #expect(parsed["b"] as? String == "first \"quoted\" \\ back")
    }
}

struct SkillsCopyTests {
    /// Makes a directory and its files read-only, as SwiftPM leaves its checkouts, or writable again.
    private func setReadOnly(_ readOnly: Bool, _ urls: [URL]) throws {
        for url in urls {
            var isDirectory: ObjCBool = false
            FileManager.default.fileExists(atPath: url.path, isDirectory: &isDirectory)
            let permissions = isDirectory.boolValue ? (readOnly ? 0o555 : 0o755) : (readOnly ? 0o444 : 0o644)
            try FileManager.default.setAttributes([.posixPermissions: permissions], ofItemAtPath: url.path)
        }
    }

    @Test func copiesTheSkillsAsWritableFiles() throws {
        let manager = FileManager.default
        let root = manager.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        let source = root.appendingPathComponent(ProjectGenerator.skillsCheckout)
        let skill = source.appendingPathComponent("swiftduet-project")
        let references = skill.appendingPathComponent("references")
        try manager.createDirectory(at: references, withIntermediateDirectories: true)
        try Data("# Project\n".utf8).write(to: skill.appendingPathComponent("SKILL.md"))
        try Data("# Compliance\n".utf8).write(to: references.appendingPathComponent("compliance.md"))
        let readOnly = [
            references.appendingPathComponent("compliance.md"),
            skill.appendingPathComponent("SKILL.md"),
            references,
            skill,
            source,
        ]
        try setReadOnly(true, readOnly)
        defer {
            try? setReadOnly(false, readOnly.reversed())
            try? manager.removeItem(at: root)
        }

        let destination = root.appendingPathComponent(".claude/skills")
        let skills = try ProjectCreator.copyTree(source, to: destination, in: root) { _ in }

        #expect(skills == 1)
        let copied = destination.appendingPathComponent("swiftduet-project/references/compliance.md")
        #expect(try String(contentsOf: copied, encoding: .utf8) == "# Compliance\n")
        for url in [
            copied,
            destination.appendingPathComponent("swiftduet-project/SKILL.md"),
            destination.appendingPathComponent("swiftduet-project/references"),
            destination.appendingPathComponent("swiftduet-project"),
        ] {
            #expect(manager.isWritableFile(atPath: url.path), "\(url.path)")
        }
        // The copy can be removed as any other file of the project.
        try manager.removeItem(at: destination)
    }
}
