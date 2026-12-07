import Foundation

/// The environment of the programs that the assistant runs: the user's `PATH`, which an application started from the
/// Finder or from a desktop's menu doesn't get, and how to find a program on it.
struct ToolEnvironment: Sendable {
    /// The variables that every program gets.
    private(set) var variables: [String: String]

    /// What separates the directories of the `PATH`.
    static var pathSeparator: Character {
        #if os(Windows)
            ";"
        #else
            ":"
        #endif
    }

    init(variables: [String: String]) {
        self.variables = variables
    }

    /// The name of the `PATH` variable, whose case Windows keeps as it was set, such as `Path`.
    private var pathKey: String {
        variables.keys.first { $0.uppercased() == "PATH" } ?? "PATH"
    }

    /// The directories of the `PATH`, in order.
    var searchPath: [String] {
        (variables[pathKey] ?? "").split(separator: Self.pathSeparator).map(String.init).filter { !$0.isEmpty }
    }

    /// The same environment, with directories added at the start of the `PATH`, and those already there kept once.
    func prepending(_ directories: [String]) -> ToolEnvironment {
        var seen = Set<String>()
        let path = (directories + searchPath).filter { seen.insert($0).inserted }
        var copy = self
        copy.variables[pathKey] = path.joined(separator: String(Self.pathSeparator))
        return copy
    }

    /// The same environment, with more variables, which replace those of the same names.
    func adding(_ extra: [String: String]) -> ToolEnvironment {
        var copy = self
        copy.variables.merge(extra) { _, new in new }
        return copy
    }

    /// The file of a program on the `PATH`, or `nil`.
    ///
    /// On Windows, as Windows itself does, the name gets each extension of `PATHEXT`, such as `.exe` and `.cmd`, and a
    /// file without one isn't a program: Node.js has an `npm` beside `npm.cmd`, which is a script for other shells.
    func locate(_ name: String) -> URL? {
        #if os(Windows)
            let extensions = (variables.first { $0.key.uppercased() == "PATHEXT" }?.value ?? ".COM;.EXE;.BAT;.CMD")
                .split(separator: ";").map { $0.lowercased() }
            let hasExtension = extensions.contains { name.lowercased().hasSuffix($0) }
            let candidates = hasExtension ? [name] : extensions.map { name + $0 }
        #else
            let candidates = [name]
        #endif
        for directory in searchPath {
            for candidate in candidates {
                let url = URL(fileURLWithPath: directory, isDirectory: true).appendingPathComponent(candidate)
                var isDirectory: ObjCBool = false
                guard FileManager.default.fileExists(atPath: url.path, isDirectory: &isDirectory),
                      !isDirectory.boolValue else {
                    continue
                }
                #if os(Windows)
                    return url
                #else
                    if FileManager.default.isExecutableFile(atPath: url.path) {
                        return url
                    }
                #endif
            }
        }
        return nil
    }

    // MARK: The user's environment

    /// The environment of this process, with the `PATH` of the user's login shell on macOS and Linux, and the usual
    /// places of developers' tools after it.
    static func current() async -> ToolEnvironment {
        let environment = ToolEnvironment(variables: ProcessInfo.processInfo.environment)
        #if os(Windows)
            return environment
        #else
            let home = FileManager.default.homeDirectoryForCurrentUser.path
            let usual = [
                "/opt/homebrew/bin",
                "/usr/local/bin",
                "\(home)/.local/bin",
                "\(home)/.swiftpm/bin",
                "\(home)/.cargo/bin",
                "/usr/bin",
                "/bin",
                "/usr/sbin",
                "/sbin",
            ]
            let shellPath = await loginShellPath(environment: environment) ?? []
            // The login shell's first, then this process's, then the usual places, each once.
            var seen = Set<String>()
            let path = (shellPath + environment.searchPath + usual).filter { seen.insert($0).inserted }
            return environment.adding(["PATH": path.joined(separator: ":")])
        #endif
    }

    #if !os(Windows)
        /// The directories of the `PATH` that the user's shell has, as an interactive login shell, where profiles such
        /// as `.zprofile` and `.zshrc` set it; `nil` if the shell doesn't answer within a few seconds.
        private static func loginShellPath(environment: ToolEnvironment) async -> [String]? {
            let shell = environment.variables["SHELL"].flatMap { $0.isEmpty ? nil : $0 } ?? "/bin/sh"
            let marker = "__CREATE_APP_ASSISTANT_PATH__"
            let script = shell.hasSuffix("fish")
                ? "printf '\\n\(marker)%s\\n' (string join : $PATH)"
                : "printf '\\n\(marker)%s\\n' \"$PATH\""
            let command = Command(
                program: URL(fileURLWithPath: shell),
                arguments: ["-l", "-i", "-c", script],
                environment: environment
            )
            guard let result = try? await command.capture(timeout: .seconds(6)),
                  let line = result.output.split(whereSeparator: \.isNewline).last(where: { $0.hasPrefix(marker) }) else {
                return nil
            }
            return line.dropFirst(marker.count).split(separator: ":").map(String.init).filter { !$0.isEmpty }
        }
    #endif
}
