import Foundation

/// Creates a project: writes its files, and runs the programs that set it up, one step at a time, telling the window
/// where it is and what the programs write.
@MainActor
final class ProjectCreator {
    /// Where the creation is, which the window tells the page.
    private(set) var creation: Creation {
        didSet { onChange(creation) }
    }

    private let generator: ProjectGenerator
    private let environment: ToolEnvironment
    private let onChange: (Creation) -> Void
    private let log: @Sendable (String) -> Void

    /// - Parameters:
    ///   - generator: The project.
    ///   - environment: The environment of the programs.
    ///   - alreadyInRepository: Whether the project's directory is inside a git repository, so that git's step is
    /// skipped.
    ///   - onChange: Called on every change of ``creation``.
    ///   - log: Called with each line for the log, on any thread.
    init(
        generator: ProjectGenerator,
        environment: ToolEnvironment,
        alreadyInRepository: Bool,
        onChange: @escaping (Creation) -> Void,
        log: @escaping @Sendable (String) -> Void
    ) {
        self.generator = generator
        self.onChange = onChange
        self.log = log
        // The programs write without colours, and without the questions and notices meant for people at a terminal.
        self.environment = environment.adding([
            "NO_COLOR": "1",
            "FORCE_COLOR": "0",
            "npm_config_color": "false",
            "npm_config_fund": "false",
            "npm_config_audit": "false",
            "npm_config_update_notifier": "false",
            "npm_config_yes": "true",
            "GIT_TERMINAL_PROMPT": "0",
        ])
        let choices = generator.choices
        func step(_ id: StepID, _ applies: Bool, unless note: String) -> Step {
            Step(id: id, status: applies ? .pending : .skipped, note: applies ? nil : note)
        }
        creation = Creation(
            root: generator.root.path,
            steps: [
                step(.files, true, unless: ""),
                step(
                    .git,
                    choices.initialisesGit && !alreadyInRepository,
                    unless: alreadyInRepository ? "Already in git repo" : "Skipped"
                ),
                step(.vite, choices.usesVite, unless: "Plain HTML/JS"),
                step(.npm, choices.usesVite, unless: "Plain HTML/JS"),
                step(.resolve, true, unless: ""),
                step(.skills, choices.agentSkills != .none, unless: "None"),
                step(.bridge, true, unless: ""),
            ],
            state: .running
        )
    }

    /// Runs the steps that apply, in order, until one fails or the task is cancelled.
    func run() async {
        log("Creating \(generator.root.path)")
        for index in creation.steps.indices where creation.steps[index].status == .pending {
            let id = creation.steps[index].id
            creation.steps[index].status = .running
            do {
                let note = try await perform(id)
                try Task.checkCancellation()
                creation.steps[index].status = .done
                creation.steps[index].note = note
            }
            catch is CancellationError {
                creation.steps[index].status = .failed
                creation.state = .cancelled
                creation.problem = "Creation cancelled. Partial files remain in \(generator.root.path)."
                log("Cancelled.")
                return
            }
            catch {
                creation.steps[index].status = .failed
                creation.state = Task.isCancelled ? .cancelled : .failed
                creation.problem = "\(error)"
                log("Failed: \(error)")
                return
            }
        }
        creation.state = .finished
        log("\(generator.name) created in \(generator.root.path).")
    }

    /// Performs a step, and returns a note on what it did.
    private func perform(_ id: StepID) async throws -> String? {
        switch id {
        case .files:
            return try await writeFiles()
        case .git:
            try await run("git", ["init"])
            return nil
        case .vite:
            try await makeFrontend()
            return generator.choices.viteTemplate
        case .npm:
            return try await installFrontend()
        case .resolve:
            try await run("swift", ["package", "resolve"])
            return nil
        case .skills:
            return try await copySkills()
        case .bridge:
            return try await generateBridge()
        }
    }

    // MARK: Steps

    /// The project's directory.
    private var root: URL {
        generator.root
    }

    /// The frontend's project.
    private var frontendDirectory: URL {
        root.appendingPathComponent("FrontendSource", isDirectory: true)
    }

    /// Writes the project's own files, creating its directory if needed.
    private func writeFiles() async throws -> String {
        let files = generator.files()
        let root = root
        let log = log
        try await Task.detached {
            try FileManager.default.createDirectory(at: root, withIntermediateDirectories: true)
            for file in files {
                try Self.write(file, in: root)
                log("Wrote \(file.path)")
            }
        }.value
        return "\(files.count) files"
    }

    /// Writes a file, creating its directories, with the permission to run it if it's a script.
    private nonisolated static func write(_ file: GeneratedFile, in root: URL) throws {
        let url = root.appendingPathComponent(file.path)
        try FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
        try file.contents.write(to: url, options: .atomic)
        #if !os(Windows)
            if file.isExecutable {
                try FileManager.default.setAttributes([.posixPermissions: 0o755], ofItemAtPath: url.path)
            }
        #endif
    }

    /// Makes the frontend's project with Vite's template, and then replaces the template's demo with the counter and
    /// sends the pages where the application finds them.
    private func makeFrontend() async throws {
        guard let template = generator.choices.viteTemplate else {
            return
        }
        try await run("npm", [
            "exec",
            "--yes",
            "--",
            "create-vite@latest",
            "FrontendSource",
            "--template",
            template,
            "--no-interactive",
            "--no-immediate",
        ])
        let generator = generator
        let frontend = frontendDirectory
        let log = log
        try await Task.detached {
            let manager = FileManager.default
            for name in ViteProject.replaced {
                let url = frontend.appendingPathComponent(name)
                if manager.fileExists(atPath: url.path) {
                    try manager.removeItem(at: url)
                    log("Removed template file \(name)")
                }
            }
            for file in generator.viteStarterFiles() {
                try Self.write(file, in: generator.root)
                log("Wrote \(file.path)")
            }
            // The configuration: the template's, with the options added, or a new one.
            let names = ["vite.config.ts", "vite.config.js", "vite.config.mjs", "vite.config.mts"]
            let existing = names.map { frontend.appendingPathComponent($0) }
                .first { manager.fileExists(atPath: $0.path) }
            let configuration = existing ?? frontend.appendingPathComponent(
                generator.choices.typeScript ? "vite.config.ts" : "vite.config.js"
            )
            let text = ViteProject.configuration(
                existing.flatMap { try? String(contentsOf: $0, encoding: .utf8) },
                for: generator
            )
            try Data(text.utf8).write(to: configuration, options: .atomic)
            log("Wrote FrontendSource/\(configuration.lastPathComponent)")
            let package = frontend.appendingPathComponent("package.json")
            if let data = try? Data(contentsOf: package), let renamed = ViteProject.packageJSON(data, for: generator) {
                try renamed.write(to: package, options: .atomic)
                log("Updated FrontendSource/package.json name to \(generator.npmPackageName)")
            }
        }.value
    }

    /// Installs the frontend's dependencies. When the template's packages disagree on the versions of their peers,
    /// which npm refuses, as Qwik's template does with Vite 8, `.npmrc` makes npm install them as it did before version
    /// 7, for `npm ci` in the scripts too, and the installation is tried again.
    private func installFrontend() async throws -> String? {
        let arguments = ["install", "--no-fund", "--no-audit"]
        guard let npm = environment.locate("npm") else {
            throw CommandError(description: "npm was not found on PATH")
        }
        let command = Command(
            program: npm,
            arguments: arguments,
            directory: frontendDirectory,
            environment: environment
        )
        log("$ " + command.commandLine)
        let lines = Lines()
        let log = log
        let status = try await command.run { line in
            lines.append(line)
            log(line)
        }
        try Task.checkCancellation()
        if status == 0 {
            return nil
        }
        guard lines.contains("ERESOLVE") else {
            throw CommandError(description: "\(command.commandLine) failed with exit code \(status)")
        }
        log(
            "Peer dependency conflict detected (ERESOLVE); writing .npmrc with legacy-peer-deps=true and retrying."
        )
        let npmrc = """
        # Allow installing templates with mismatched peer dependency ranges (npm 7+ strict peer resolution).
        legacy-peer-deps=true
        
        """
        try Data(npmrc.utf8).write(to: frontendDirectory.appendingPathComponent(".npmrc"), options: .atomic)
        try await run(command)
        return "legacy-peer-deps"
    }

    /// Copies SwiftDuet's agent skills from its checkout into the directories that the chosen agents read. Each file
    /// is written anew rather than copied, so that it doesn't keep the checkout's permissions, which are read-only. A
    /// version of SwiftDuet without skills leaves the step done, with a note that says so.
    private func copySkills() async throws -> String {
        let root = root
        let source = root.appendingPathComponent(ProjectGenerator.skillsCheckout, isDirectory: true)
        let destinations = generator.choices.agentSkills.directories.map {
            root.appendingPathComponent($0, isDirectory: true)
        }
        let version = generator.swiftDuetVersion
        let log = log
        return try await Task.detached {
            var isDirectory: ObjCBool = false
            guard FileManager.default.fileExists(atPath: source.path, isDirectory: &isDirectory),
                  isDirectory.boolValue
            else {
                log("SwiftDuet \(version) has no agent skills: nothing to copy.")
                return "None in \(version)"
            }
            var skills = 0
            for destination in destinations {
                skills = try Self.copyTree(source, to: destination, in: root, log: log)
            }
            return "\(skills) skills"
        }.value
    }

    /// Copies a directory's files and directories into another, which it creates, as new files with the default
    /// permissions, and returns the number of skills, the directories that have a `SKILL.md`.
    nonisolated static func copyTree(
        _ source: URL,
        to destination: URL,
        in root: URL,
        log: @Sendable (String) -> Void
    ) throws -> Int {
        let manager = FileManager.default
        try manager.createDirectory(at: destination, withIntermediateDirectories: true)
        let start = source.standardizedFileURL.pathComponents.count
        let rootStart = root.standardizedFileURL.pathComponents.count
        guard let items = manager.enumerator(
            at: source,
            includingPropertiesForKeys: [.isDirectoryKey, .isRegularFileKey],
            options: [.skipsHiddenFiles]
        ) else {
            throw CommandError(description: "Can't read \(source.path)")
        }
        var skills = 0
        for case let item as URL in items {
            let components = item.standardizedFileURL.pathComponents.dropFirst(start)
            let target = components.reduce(destination) { $0.appendingPathComponent($1) }
            let values = try item.resourceValues(forKeys: [.isDirectoryKey, .isRegularFileKey])
            if values.isDirectory == true {
                try manager.createDirectory(at: target, withIntermediateDirectories: true)
            }
            else if values.isRegularFile == true {
                try manager.createDirectory(
                    at: target.deletingLastPathComponent(),
                    withIntermediateDirectories: true
                )
                try Data(contentsOf: item).write(to: target)
                log("Wrote " + target.standardizedFileURL.pathComponents.dropFirst(rootStart).joined(separator: "/"))
                if item.lastPathComponent == "SKILL.md" {
                    skills += 1
                }
            }
        }
        return skills
    }

    /// Generates the window's code for the page with `swift run sd-cli generate`. It builds `sd-cli` first, from the
    /// version of SwiftDuet that the package resolves to, which leaves it built for the project's scripts.
    private func generateBridge() async throws -> String {
        try await run("swift", Array(generator.generateCommand.dropFirst()))
        return generator.bridgePath
    }

    // MARK: Programs

    /// Runs a program found on the `PATH`, in the project's directory or another, and throws if it fails.
    private func run(_ name: String, _ arguments: [String], in directory: URL? = nil) async throws {
        guard let program = environment.locate(name) else {
            throw CommandError(description: "\(name) was not found on PATH")
        }
        try await run(Command(
            program: program,
            arguments: arguments,
            directory: directory ?? root,
            environment: environment
        ))
    }

    /// The lines that a program wrote, kept from another thread, to look for a word in them.
    private final class Lines: @unchecked Sendable {
        private var lines: [String] = []
        private let lock = NSLock()

        /// Keeps a line.
        func append(_ line: String) {
            lock.withLock { lines.append(line) }
        }

        /// Whether a line has a word.
        func contains(_ word: String) -> Bool {
            lock.withLock { lines.contains { $0.contains(word) } }
        }
    }

    /// Runs a command, sending what it writes to the log, and throws if it fails.
    private func run(_ command: Command) async throws {
        log("$ " + command.commandLine)
        let status = try await command.run(output: log)
        try Task.checkCancellation()
        guard status == 0 else {
            throw CommandError(description: "\(command.commandLine) failed with exit code \(status)")
        }
    }
}
