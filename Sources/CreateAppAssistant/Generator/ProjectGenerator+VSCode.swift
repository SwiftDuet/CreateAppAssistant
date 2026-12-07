extension ProjectGenerator {
    /// The configuration of Visual Studio Code: the scripts as tasks, debugging with the Swift extension, the settings
    /// and the extensions it recommends.
    func vsCodeFiles() -> [GeneratedFile] {
        [
            GeneratedFile(".vscode/tasks.json", vsCodeTasks.text),
            GeneratedFile(".vscode/launch.json", vsCodeLaunch.text),
            GeneratedFile(".vscode/settings.json", vsCodeSettings.text),
            GeneratedFile(".vscode/extensions.json", vsCodeExtensions.text),
        ]
    }

    // MARK: Tasks

    /// A task that runs one of the scripts, with Python 3, which is `python` on Windows.
    private func scriptTask(
        _ label: String,
        _ script: String,
        detail: String,
        extra: [(String, JSONText)] = []
    ) -> JSONText {
        .object([
            ("label", .string(label)),
            ("detail", .string(detail)),
            ("type", .string("process")),
            ("command", .string("python3")),
            ("args", .array([.string("Scripts/\(script)")])),
            ("windows", .object([("command", .string("python"))])),
            ("options", .object([("cwd", .string("${workspaceFolder}"))])),
            ("problemMatcher", .array([])),
        ] + extra)
    }

    /// A task that runs a command, with `Binaries` first on the `PATH` when the project builds SwiftDuet's tools there.
    private func commandTask(
        _ label: String,
        _ command: String,
        _ arguments: [String],
        detail: String,
        extra: [(String, JSONText)] = []
    ) -> JSONText {
        var options: [(String, JSONText)] = [("cwd", .string("${workspaceFolder}"))]
        var members: [(String, JSONText)] = [
            ("label", .string(label)),
            ("detail", .string(detail)),
            ("type", .string("process")),
            ("command", .string(command)),
            ("args", .array(arguments.map { .string($0) })),
        ]
        if choices.installsTools {
            options.append(("env", .object([("PATH", .string("${workspaceFolder}/Binaries:${env:PATH}"))])))
            members.append((
                "windows",
                .object([("options", .object([
                    ("cwd", .string("${workspaceFolder}")),
                    ("env", .object([("PATH", .string("${workspaceFolder}\\Binaries;${env:PATH}"))])),
                ]))])
            ))
        }
        return .object(members + [("options", .object(options)), ("problemMatcher", .array([]))] + extra)
    }

    /// The tasks that prepare the debug build, in order: the frontend or the window's code, and the cassette.
    private var preparationTasks: [JSONText] {
        var tasks: [JSONText] = []
        if choices.usesVite {
            tasks.append(scriptTask(
                "Build the frontend",
                "BuildFrontend.py",
                detail: "Generates the window's code with sdgen, and compiles FrontendSource with Vite"
            ))
        }
        else {
            tasks.append(commandTask(
                "Generate the window's code",
                "sdgen",
                sdgenArguments,
                detail: "Generates the JavaScript of the window with sdgen"
            ))
        }
        if let packArguments {
            tasks.append(commandTask(
                "Pack the cassette",
                "sdcassette",
                packArguments,
                detail: "Packs Sources/Frontend into the cassette"
            ))
        }
        return tasks
    }

    /// `tasks.json`: the scripts, and the steps of the debug builds.
    var vsCodeTasks: JSONText {
        var tasks = [
            scriptTask(
                "Run",
                "Run.py",
                detail: "Scripts/Run.py: prepares the build and runs the application",
                extra: [("group", .object([("kind", .string("build")), ("isDefault", .bool(true))]))]
            ),
            scriptTask(
                "Distribute",
                "Distribute.py",
                detail: "Scripts/Distribute.py: makes a distributable with sdbundler"
            ),
            scriptTask(
                "Generate the window's code with sdgen",
                "Gen.py",
                detail: "Scripts/Gen.py: generates the window's code once"
            ),
            scriptTask(
                "Watch the window with sdgen",
                "HotGen.py",
                detail: "Scripts/HotGen.py: generates the window's code again whenever it changes",
                extra: [("isBackground", .bool(true))]
            ),
        ]
        if choices.usesVite {
            tasks.append(scriptTask(
                "Run the frontend in the browser",
                "HotRunFrontend.py",
                detail: "Scripts/HotRunFrontend.py: Vite's development server, with the page in the browser",
                extra: [("isBackground", .bool(true))]
            ))
        }
        if choices.isHotReloadable {
            tasks.append(scriptTask(
                "Hot run",
                "HotRun.py",
                detail: "Scripts/HotRun.py: Vite's development server, and the application with HotReloadable"
            ))
        }
        if choices.swiftFormat {
            tasks.append(scriptTask(
                "Format",
                "Format.py",
                detail: "Scripts/Format.py: formats the Swift with swiftformat"
            ))
        }
        if choices.installsTools {
            tasks.append(scriptTask(
                "Install SwiftDuet's tools",
                "InstallTools.py",
                detail: "Scripts/InstallTools.py: builds sdgen, sdcassette and sdbundler into Binaries"
            ))
        }
        let preparation = preparationTasks
        tasks += preparation
        tasks.append(commandTask(
            "Build for debugging",
            "swift",
            ["build", "--product", name],
            detail: "Builds the debug build, for the debugger"
        ))
        tasks.append(.object([
            ("label", .string("Prepare the debug build")),
            ("dependsOrder", .string("sequence")),
            ("dependsOn", .array((preparation.map(Self.label) + ["Build for debugging"]).map { .string($0) })),
            ("problemMatcher", .array([])),
        ]))
        if choices.isHotReloadable {
            tasks.append(.object([
                ("label", .string("Vite's development server")),
                ("detail", .string("npm run dev, at http://localhost:5173, which the HotReloadable build shows")),
                ("type", .string("npm")),
                ("script", .string("dev")),
                ("path", .string("FrontendSource")),
                ("isBackground", .bool(true)),
                ("problemMatcher", .object([
                    ("owner", .string("vite")),
                    ("pattern", .object([("regexp", .string("^__never__$"))])),
                    ("background", .object([
                        ("activeBegins", .bool(true)),
                        ("beginsPattern", .string("VITE")),
                        ("endsPattern", .string("Local:")),
                    ])),
                ])),
            ]))
            tasks.append(commandTask(
                "Build for debugging with hot reload",
                "swift",
                ["build", "--product", name, "--traits", "HotReloadable", "--scratch-path", ".build/HotRun"],
                detail: "Builds the debug build with the HotReloadable trait, in a build directory of its own"
            ))
            tasks.append(.object([
                ("label", .string("Prepare the hot reload build")),
                ("dependsOrder", .string("sequence")),
                // The cassette, if the pages go in one, is still packed: a cassette linked into the executable must be
                // there for it to build.
                ("dependsOn", .array((preparation.map(Self.label) + [
                    "Vite's development server",
                    "Build for debugging with hot reload",
                ]).map { .string($0) })),
                ("problemMatcher", .array([])),
            ]))
        }
        return .object([("version", .string("2.0.0")), ("tasks", .array(tasks))])
    }

    /// The label of a task.
    private static func label(_ task: JSONText) -> String {
        guard case let .object(members) = task,
              case let .string(label)? = members.first(where: { $0.0 == "label" })?.1 else {
            return ""
        }
        return label
    }

    // MARK: Debugging

    /// `launch.json`: the application under the Swift extension's debugger, after the build is prepared.
    var vsCodeLaunch: JSONText {
        func configuration(_ title: String, buildDirectory: String, task: String) -> JSONText {
            .object([
                ("type", .string("swift")),
                ("request", .string("launch")),
                ("name", .string(title)),
                ("program", .string("${workspaceFolder}/\(buildDirectory)/debug/\(name)")),
                ("windows", .object([("program", .string("${workspaceFolder}/\(buildDirectory)/debug/\(name).exe"))])),
                ("args", .array([])),
                ("cwd", .string("${workspaceFolder}")),
                ("preLaunchTask", .string(task)),
            ])
        }
        var configurations = [configuration("Debug \(name)", buildDirectory: ".build", task: "Prepare the debug build")]
        if choices.isHotReloadable {
            configurations.append(configuration(
                "Debug \(name) with hot reload",
                buildDirectory: ".build/HotRun",
                task: "Prepare the hot reload build"
            ))
        }
        return .object([("version", .string("0.2.0")), ("configurations", .array(configurations))])
    }

    // MARK: Settings and extensions

    /// `settings.json`: the launch configurations are these, and the builds stay out of searches.
    var vsCodeSettings: JSONText {
        let excluded: [(String, JSONText)] = [
            ("**/.build", .bool(true)),
            ("**/.bundlerBuild", .bool(true)),
            ("**/node_modules", .bool(true)),
            ("Distributables", .bool(true)),
        ]
        return .object([
            ("swift.autoGenerateLaunchConfigurations", .bool(false)),
            ("search.exclude", .object(excluded)),
            ("files.watcherExclude", .object([
                ("**/.build/**", .bool(true)),
                ("**/.bundlerBuild/**", .bool(true)),
                ("**/node_modules/**", .bool(true)),
            ])),
        ])
    }

    /// `extensions.json`: Swift's, Python's, and the framework's.
    var vsCodeExtensions: JSONText {
        var extensions = ["swiftlang.swift-vscode", "ms-python.python"]
        switch choices.framework {
        case .vue: extensions.append("Vue.volar")
        case .svelte: extensions.append("svelte.svelte-vscode")
        case .lit: extensions.append("runem.lit-plugin")
        default: break
        }
        return .object([("recommendations", .array(extensions.map { .string($0) }))])
    }
}
