@testable import CreateAppAssistant
import Foundation
import Testing

/// Choices with sensible values, which each test changes.
func choices(
    framework: Framework = .react,
    typeScript: Bool = true,
    distribution: Distribution = .files,
    hotReload: Bool = false,
    configure: (inout Choices) -> Void = { _ in }
) -> Choices {
    var choices = Choices(
        name: "MyApp",
        appID: "com.example.myapp",
        author: "Ana Silva",
        location: "/tmp/Projects",
        createsFolder: true,
        initialisesGit: true,
        framework: framework,
        typeScript: typeScript,
        packageManager: .npm,
        distribution: distribution,
        hotReload: hotReload,
        macOS: true,
        windows: true,
        linux: true,
        macOSArchitecture: .universal,
        windowsPackaging: .copy,
        linuxPackaging: .static,
        category: .utilities,
        agentSkills: .none,
        licence: .mit,
        swiftFormat: true,
        vsCode: true,
        argumentParser: false
    )
    configure(&choices)
    return choices
}

/// The generator of a project made of choices.
func generator(_ choices: Choices) -> ProjectGenerator {
    .init(choices: choices, swiftDuetVersion: "0.0.2", year: 2026, icon: Data([0x89, 0x50]))
}

/// The text of one of a project's files.
func text(_ path: String, of generator: ProjectGenerator) throws -> String {
    let file = try #require(generator.files().first { $0.path == path }, "\(path) is missing")
    return .init(decoding: file.contents, as: UTF8.self)
}

/// Every combination of frontend and distribution.
let combinations: [(Framework, Bool, Distribution, Bool)] = Framework.allCases.flatMap { framework in
    [true, false].flatMap { typeScript in
        Distribution.allCases.flatMap { distribution in
            [false, true].map { hotReload in (framework, typeScript, distribution, hotReload) }
        }
    }
}

struct ProjectGeneratorTests {
    @Test func placesThePagesAsTheModelSays() {
        let files = generator(choices(distribution: .files))
        #expect(files.pagesDirectory == "Sources/MyApp/Frontend")
        #expect(files.cassettePath == nil)
        #expect(files.packCommand == nil)

        let cassette = generator(choices(distribution: .cassette))
        #expect(cassette.pagesDirectory == "Sources/Frontend")
        #expect(cassette.packCommand == [
            "swift",
            "run",
            "sd-cli",
            "cassette",
            "pack",
            "Sources/Frontend",
            "--output",
            "Sources/MyApp/Frontend/Main.cassette",
        ])

        let linked = generator(choices(distribution: .linked))
        #expect(linked.pagesDirectory == "Sources/Frontend")
        #expect(linked.packCommand == [
            "swift",
            "run",
            "sd-cli",
            "cassette",
            "pack",
            "Sources/Frontend",
            "--output",
            "Sources/FrontendCassette/Main.cassette",
            "--c-source",
            "--name",
            "Main",
        ])
    }

    @Test func generatesTheWindowsCodeWhereThePageFindsIt() {
        let typeScript = generator(choices())
        #expect(typeScript.exposedPath == "/FrontendSource/src/bridge/MainWindow.ts")
        #expect(typeScript.bridgePath == "FrontendSource/src/bridge/MainWindow.ts")
        #expect(
            typeScript.generateCommand.joined(separator: " ") ==
                "swift run sd-cli generate Sources/MyApp -e ts -r ."
        )

        let javaScript = generator(choices(typeScript: false))
        #expect(
            javaScript.generateCommand.joined(separator: " ") ==
                "swift run sd-cli generate Sources/MyApp -e js -r ."
        )

        let plain = generator(choices(framework: .plain))
        #expect(plain.exposedPath == "Frontend/MainWindow.js")
        #expect(plain.bridgePath == "Sources/MyApp/Frontend/MainWindow.js")
        #expect(plain.generateCommand.joined(separator: " ") == "swift run sd-cli generate Sources/MyApp -e js")

        let plainCassette = generator(choices(framework: .plain, distribution: .linked))
        #expect(plainCassette.bridgePath == "Sources/Frontend/MainWindow.js")
        #expect(plainCassette.generateCommand == javaScript.generateCommand)
    }

    @Test func namesTheFrontendsPackage() {
        #expect(generator(choices()).npmPackageName == "my-app-frontend")
        #expect(generator(choices { $0.name = "UUIDBar" }).npmPackageName == "uuid-bar-frontend")
        #expect(generator(choices { $0.name = "Clicker" }).npmPackageName == "clicker-frontend")
        #expect(generator(choices { $0.name = "my_app2" }).npmPackageName == "my-app2-frontend")
    }

    @Test func writesTheFilesOfTheModel() {
        let paths = Set(generator(choices()).files().map(\.path))
        for path in [
            "README.md",
            "LICENSE",
            "Package.swift",
            "Distribute.yaml",
            ".gitignore",
            ".swift-version",
            ".swiftformat",
            "Artwork/.gitignore",
            "Artwork/Icon/Icon.png",
            "Documentation/.gitignore",
            "Distributables/.gitignore",
            "Sources/MyApp/App.swift",
            "Sources/MyApp/MainWindow.swift",
            "Sources/MyApp/Counter.swift",
            "Sources/MyApp/Frontend/.gitignore",
            "Sources/SDBundlerMailbox/AppIdentity.swift",
            "Tests/MyAppTests/CounterTests.swift",
            "Scripts/README.md",
            "Scripts/Run.py",
            "Scripts/Gen.py",
            "Scripts/HotGen.py",
            "Scripts/Distribute.py",
            "Scripts/BuildFrontend.py",
            "Scripts/HotRunFrontend.py",
            "Scripts/Format.py",
            ".vscode/tasks.json",
            ".vscode/launch.json",
            ".vscode/settings.json",
            ".vscode/extensions.json",
        ] {
            #expect(paths.contains(path), "\(path)")
        }
        #expect(!paths.contains("Scripts/HotRun.py"))
        #expect(!paths.contains("Sources/FrontendCassette/.gitignore"))
    }

    /// The hot reload build links a linked cassette too, so HotRun.py packs it first, and only then.
    @Test(arguments: Distribution.allCases)
    func hotRunPacksALinkedCassette(distribution: Distribution) throws {
        let project = generator(choices(framework: .react, distribution: distribution, hotReload: true))
        let script = try text("Scripts/HotRun.py", of: project)
        #expect(script.contains(#""cassette", "pack""#) == (distribution == .linked))
        #expect(script.contains("Scripts/BuildFrontend.py") == (distribution == .linked))
    }

    @Test(arguments: Distribution.allCases)
    func writesThePagesByHandWithoutVite(distribution: Distribution) throws {
        let project = generator(choices(framework: .plain, distribution: distribution))
        let paths = Set(project.files().map(\.path))
        for page in ["index.html", "main.js", "style.css"] {
            #expect(paths.contains("\(project.pagesDirectory)/\(page)"))
        }
        let index = try text("\(project.pagesDirectory)/index.html", of: project)
        #expect(index.contains("<title>MyApp</title>"))
        #expect(index.contains("Sources/MyApp/MainWindow.swift"))
        #expect(!index.contains("{{"))
        #expect(!paths.contains("Scripts/BuildFrontend.py"))
    }

    @Test func leavesOutWhatIsntAskedFor() {
        let paths = Set(generator(choices {
            $0.swiftFormat = false
            $0.vsCode = false
        }).files().map(\.path))
        for path in [
            ".swiftformat",
            ".swift-version",
            "Scripts/Format.py",
            ".vscode/tasks.json",
        ] {
            #expect(!paths.contains(path), "\(path)")
        }
    }

    @Test func dependsOnSwiftDuetByVersion() throws {
        let manifest = try text("Package.swift", of: generator(choices()))
        #expect(manifest.contains(#".package(url: "https://github.com/SwiftDuet/SwiftDuet.git", from: "0.0.2")"#))
        #expect(manifest.contains(#"resources: [.copy("Frontend")]"#))
        #expect(!manifest.contains("Cassette"))
        #expect(!manifest.contains("traits:"))
        #expect(!manifest.contains("swift-argument-parser"))
        #expect(!(try text("Sources/MyApp/App.swift", of: generator(choices()))).contains("ArgumentParser"))
    }

    @Test func readsTheCommandLineWithSwiftArgumentParser() throws {
        let project = generator(choices { $0.argumentParser = true })
        let manifest = try text("Package.swift", of: project)
        #expect(manifest.contains(
            #".package(url: "https://github.com/apple/swift-argument-parser.git", from: "\#(ProjectGenerator.argumentParserVersion)")"#
        ))
        // The executable and its tests, which parse the command line too.
        let product = #".product(name: "ArgumentParser", package: "swift-argument-parser"),"#
        #expect(manifest.components(separatedBy: product).count == 3)

        let app = try text("Sources/MyApp/App.swift", of: project)
        #expect(app.contains("import ArgumentParser"))
        #expect(app.contains("@main\nstruct MyApp: ParsableCommand {"))
        #expect(app.contains("version: AppIdentity.version"))
        #expect(app.contains("Desktop.shared.delegate = AppDelegate(count: count)"))
        let window = try text("Sources/MyApp/MainWindow.swift", of: project)
        #expect(window.contains("    @Tell var count: Int\n"))
        #expect(window.contains("    init(count: Int) {\n        counter = Counter(value: count)\n        self.count = count\n"))
        #expect(try text("Sources/MyApp/Counter.swift", of: project).contains("init(value: Int = 0)"))
        let tests = try text("Tests/MyAppTests/CounterTests.swift", of: project)
        #expect(tests.hasPrefix("import ArgumentParser\n@testable import MyApp\n"))
        #expect(tests.contains(#"try MyApp.parse(["--count", "7"]).count == 7"#))
        #expect(try text("README.md", of: project).contains("`swift run MyApp --count 10`"))
    }

    @Test func linksTheCassetteIntoTheExecutable() throws {
        let project = generator(choices(distribution: .linked, hotReload: true))
        let manifest = try text("Package.swift", of: project)
        #expect(manifest.contains(#"name: "FrontendCassette""#))
        #expect(manifest.contains(#""FrontendCassette","#))
        #expect(manifest.contains(#".product(name: "Cassette", package: "SwiftDuet")"#))
        #expect(!manifest.contains("resources:"))
        #expect(manifest.contains(#"name: "HotReloadable""#))
        let window = try text("Sources/MyApp/MainWindow.swift", of: project)
        #expect(window.contains(#"CassettePage(embedded: "Main")"#))
        #expect(window.contains("#if HotReloadable"))
        #expect(window.contains("import Cassette"))
    }

    @Test func readsTheCassetteFromTheBundle() throws {
        let window = try text("Sources/MyApp/MainWindow.swift", of: generator(choices(distribution: .cassette)))
        #expect(window
            .contains(#"Bundle.module.url(forResource: "Main", withExtension: "cassette", subdirectory: "Frontend")"#))
        #expect(window.contains("CassettePage(Self.cassette)"))
        #expect(!window.contains("#if HotReloadable"))
    }

    @Test func makesAProfileForEachPlatform() throws {
        let configuration = try text("Distribute.yaml", of: generator(choices { $0.windows = false }))
        #expect(configuration
            .contains("\"Mac: Base\":\n  MacOSAppBundle:\n    Category: public.app-category.utilities"))
        #expect(!configuration.contains("WindowsExeFolder"))
        #expect(configuration.contains("    Packaging: static\n    Categories: [Utility]"))
        #expect(configuration.contains("  Copyright: © 2026 Ana Silva"))
        #expect(configuration.contains("  AppID: com.example.myapp"))
    }

    @Test(arguments: [(MacArchitecture.universal, "[arm64, x86_64]"), (.appleSilicon, "[arm64]")])
    func writesTheArchitecturesOfTheMacProfile(architecture: MacArchitecture, list: String) throws {
        let configuration = try text("Distribute.yaml", of: generator(choices { $0.macOSArchitecture = architecture }))
        #expect(configuration.contains("    Architectures: \(list)\n"))
    }

    /// The scripts, the plan and Visual Studio Code's task run the frontend with the package manager that was chosen.
    @Test(arguments: PackageManager.allCases)
    func runsTheFrontendWithItsPackageManager(manager: PackageManager) async throws {
        let project = generator(choices(framework: .react, hotReload: true) { $0.packageManager = manager })
        let program = manager.program
        let build = try text("Scripts/BuildFrontend.py", of: project)
        #expect(build.contains("manager = shutil.which(\"\(program)\")"))
        #expect(build.contains("\(program) was not found on PATH. \(manager.installation) to build the frontend."))
        #expect(build.contains("run([manager, \(manager.restore.map { "\"\($0)\"" }.joined(separator: ", "))], source)"))
        #expect(build.contains("run([manager, \(manager.script("build").map { "\"\($0)\"" }.joined(separator: ", "))], source)"))
        let dev = manager.script("dev", passing: ["--clearScreen", "false"]).map { "\"\($0)\"" }.joined(separator: ", ")
        for script in ["HotRun.py", "HotRunFrontend.py"] {
            #expect(try text("Scripts/\(script)", of: project).contains("[manager, \(dev)], cwd=source"), "\(script)")
        }
        // Nothing of another package manager is left in them.
        for file in project.files() where file.path.hasPrefix("Scripts/") && file.path.hasSuffix(".py") {
            let contents = String(decoding: file.contents, as: UTF8.self)
            // `pnpm` has `npm` in it.
            #expect(manager == .npm || !contents.replacingOccurrences(of: "pnpm", with: "").contains("npm"), "\(file.path)")
        }
        let plan = project.plan()
        #expect(plan.files.contains("FrontendSource/\(manager.lockfile)"))
        #expect(plan.commands.contains(manager.scaffold(template: "react-ts").joined(separator: " ")))
        #expect(plan.commands.contains("\(program) \(manager.install.joined(separator: " "))   (in FrontendSource)"))
        let tasks = try text(".vscode/tasks.json", of: project)
        #expect(tasks.contains("\"type\": \"npm\"") == (manager == .npm))
        #expect(try text("Scripts/README.md", of: project).contains(manager.requirement))
        let environment = await ToolEnvironment.current()
        if let python = environment.locate("python3") {
            let directory = FileManager.default.temporaryDirectory
                .appendingPathComponent("CreateAppAssistantTests-" + UUID().uuidString)
            defer { try? FileManager.default.removeItem(at: directory) }
            try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
            var paths: [String] = []
            for (index, script) in project.files().filter({ $0.path.hasSuffix(".py") }).enumerated() {
                let url = directory.appendingPathComponent("\(index).py")
                try script.contents.write(to: url)
                paths.append(url.path)
            }
            let check = "import ast, sys\nfor path in sys.argv[1:]:\n    ast.parse(open(path, encoding='utf-8').read(), path)\n"
            let (status, output) = try await Command(
                program: python,
                arguments: ["-c", check] + paths,
                environment: environment
            ).capture()
            #expect(status == 0, "\(output)")
        }
    }

    @Test func quotesWhatYAMLWouldMisread() {
        #expect(ProjectGenerator.yamlScalar("© 2026 Ana Silva") == "© 2026 Ana Silva")
        #expect(ProjectGenerator.yamlScalar("Ana: the author") == "\"Ana: the author\"")
        #expect(ProjectGenerator.yamlScalar("#1 fan") == "\"#1 fan\"")
        #expect(ProjectGenerator.yamlScalar("-dash") == "\"-dash\"")
    }

    @Test func writesTheIdentityForTheFirstProfile() throws {
        let identity = try text(
            "Sources/SDBundlerMailbox/AppIdentity.swift",
            of: generator(choices { $0.macOS = false })
        )
        #expect(identity.contains(#"public static let profile = "Windows""#))
        #expect(identity.contains(#"public static let copyright: String? = "© 2026 Ana Silva""#))
    }

    @Test func runsTheScriptsFromTheRoot() throws {
        let run = try text("Scripts/Run.py", of: generator(choices(distribution: .cassette)))
        #expect(run.hasPrefix("#!/usr/bin/env python3\n"))
        #expect(run.contains("os.chdir(root)"))
        #expect(run.contains(#"[sys.executable, "Scripts/BuildFrontend.py"],"#))
        #expect(run
            .contains(
                #"["swift", "run", "sd-cli", "cassette", "pack", "Sources/Frontend", "--output", "Sources/MyApp/Frontend/Main.cassette"],"#
            ))
        #expect(run.contains(#"["swift", "run", "MyApp"],"#))
    }

    /// The scripts and Visual Studio Code's tasks run the `sd-cli` of the project's SwiftDuet, never one on the PATH.
    @Test(arguments: combinations)
    func runsSDCLIWithSwiftRun(
        framework: Framework,
        typeScript: Bool,
        distribution: Distribution,
        hotReload: Bool
    ) throws {
        let project = generator(choices(
            framework: framework,
            typeScript: typeScript,
            distribution: distribution,
            hotReload: hotReload
        ))
        for file in project.files() where file.path.hasSuffix(".py") || file.path == ".vscode/tasks.json" {
            let words = String(decoding: file.contents, as: UTF8.self).filter { !$0.isWhitespace }
            let runs = words.components(separatedBy: #""sd-cli""#).dropLast()
            #expect(runs.allSatisfy { $0.hasSuffix(#""run","#) }, "\(file.path)")
        }
        #expect(try text("Scripts/Gen.py", of: project).contains(#"["swift", "run", "sd-cli", "generate", "#))
        #expect(try text("Scripts/Distribute.py", of: project).contains(#"["swift", "run", "sd-cli", "bundle", "#))
    }

    @Test func writesAReadableScriptsReadme() throws {
        let full = try text(
            "Scripts/README.md",
            of: generator(choices(framework: .react, typeScript: true, distribution: .cassette, hotReload: true))
        )
        #expect(full.contains("# Scripts"))
        #expect(full.contains("Node.js and `npm`"))
        #expect(full.contains("`HotRun.py`"))
        #expect(full.contains("`BuildFrontend.py`"))
        #expect(full.contains("`Format.py`"))
        #expect(full.contains("`swift run sd-cli`"))
        #expect(full.contains("Builds the frontend, packs `Sources/Frontend/` into the cassette, and launches a debug build"))
        #expect(full.contains("`Sources/Frontend/`"))
        #expect(full.contains("`FrontendSource/src/bridge/MainWindow.ts`"))
        #expect(full.contains("`Sources/MyApp/Frontend/Main.cassette`"))

        let minimal = try text(
            "Scripts/README.md",
            of: generator(choices(framework: .plain, typeScript: false, distribution: .files, hotReload: false) {
                $0.swiftFormat = false
            })
        )
        #expect(!minimal.contains("Node.js"))
        #expect(!minimal.contains("`HotRun.py`"))
        #expect(!minimal.contains("`BuildFrontend.py`"))
        #expect(!minimal.contains("`Format.py`"))
        #expect(!minimal.contains("not committed to git"))
        #expect(minimal.contains("Generates the JavaScript window bindings and launches a debug build"))
        #expect(minimal.contains("`swift run sd-cli`"))
    }

    @Test func ignoresWhatIsGenerated() throws {
        let project = generator(choices(distribution: .linked))
        #expect(try text("Sources/Frontend/.gitignore", of: project).hasSuffix("*\n!.gitignore\n"))
        #expect(try text("Sources/FrontendCassette/.gitignore", of: project).contains("*.cassette.c"))
        let plain = generator(choices(framework: .plain, distribution: .cassette))
        #expect(try text("Sources/MyApp/Frontend/.gitignore", of: plain).contains("*.cassette"))
        #expect(!plain.files().contains { $0.path == "Sources/Frontend/.gitignore" })
    }

    @Test func licensesTheCode() throws {
        #expect(try text("LICENSE", of: generator(choices())).contains("Copyright (c) 2026 Ana Silva"))
        #expect(try text("LICENSE", of: generator(choices { $0.licence = .apache })).contains("Apache License"))
        #expect(try text("LICENSE", of: generator(choices { $0.licence = .reserved })) ==
            "Copyright © 2026 Ana Silva. All rights reserved.\n")
    }

    @Test(arguments: Framework.allCases.filter { $0 != .plain }, [true, false])
    func replacesTheDemoOfEachTemplate(framework: Framework, typeScript: Bool) throws {
        let project = generator(choices(framework: framework, typeScript: typeScript))
        let files = project.viteStarterFiles()
        let paths = Set(files.map(\.path))
        #expect(paths.contains("FrontendSource/index.html"))
        #expect(paths.contains("FrontendSource/src/style.css"))
        for file in files {
            let text = String(decoding: file.contents, as: UTF8.self)
            #expect(!text.contains("{{AppName}}") && !text.contains("{{WindowFile}}"), "\(file.path)")
        }
        let sources = files.filter { $0.path.hasPrefix("FrontendSource/src/") && !$0.path.hasSuffix(".css") }
        let bridge = typeScript ? "'./bridge/MainWindow'" : "'./bridge/MainWindow.js'"
        #expect(sources.contains { String(decoding: $0.contents, as: UTF8.self).contains(bridge) }, "\(framework)")
    }

    @Test func addsItsOptionsToVitesConfiguration() {
        let project = generator(choices())
        let template = """
        import react from '@vitejs/plugin-react'
        import { defineConfig } from 'vite'
        
        // https://vite.dev/config/
        export default defineConfig({
          plugins: [react()],
        })
        
        """
        let configuration = ViteProject.configuration(template, for: project)
        #expect(configuration.contains("  base: './',\n  build: {\n    outDir: '../Sources/MyApp/Frontend',"))
        #expect(configuration.contains("  plugins: [react()],\n})"))
        #expect(configuration.contains("strictPort: true"))
        #expect(configuration.contains("license: { fileName: 'Licenses.md' },"))
        let new = ViteProject.configuration(nil, for: project)
        #expect(new.hasPrefix("import { defineConfig } from 'vite'"))
        #expect(new.hasSuffix("  },\n})\n"))
    }

    @Test func namesTheTemplatesPackage() throws {
        let template = Data("{\n  \"name\": \"frontendsource\",\n  \"private\": true\n}\n".utf8)
        let renamed = try #require(ViteProject.packageJSON(template, for: generator(choices())))
        let object = try #require(try JSONSerialization.jsonObject(with: renamed) as? [String: Any])
        #expect(object["name"] as? String == "my-app-frontend")
        #expect((object["description"] as? String)?.contains("MyApp") == true)
        #expect(object["private"] as? Bool == true)
    }

    @Test func plansTheFilesAndTheCommands() {
        let plan = generator(choices()).plan()
        #expect(plan.root == "/tmp/Projects/MyApp")
        #expect(plan.files.contains(".git/HEAD"))
        #expect(plan.files.contains("FrontendSource/src/bridge/MainWindow.ts"))
        #expect(plan.files.contains("FrontendSource/src/App.tsx"))
        #expect(plan.commands.first == "git init")
        #expect(plan.commands.last == "swift run sd-cli generate Sources/MyApp -e ts -r .")
        #expect(plan.files == plan.files.sorted())
    }

    @Test(arguments: AgentSkills.allCases)
    func plansTheAgentSkillsWhereTheAgentsReadThem(_ option: AgentSkills) {
        let generator = generator(choices { $0.agentSkills = option })
        let plan = generator.plan()
        for directory in [".claude/skills", ".agents/skills"] {
            let planned = plan.files.contains("\(directory)/swiftduet-project/SKILL.md")
            #expect(planned == option.directories.contains(directory), "\(directory)")
        }
        let copies = plan.commands.contains { $0.hasPrefix("copy \(ProjectGenerator.skillsCheckout)") }
        #expect(copies == (option != .none))
        // The skills come from the checkout, not from the assistant.
        #expect(!generator.files().contains { $0.path.contains("/skills/") })
    }

    @Test func writesConfigurationsOfVisualStudioCodeThatParse() throws {
        for (framework, typeScript, distribution, hotReload) in combinations {
            let project = generator(choices(
                framework: framework,
                typeScript: typeScript,
                distribution: distribution,
                hotReload: hotReload
            ))
            for file in project.vsCodeFiles() {
                #expect(throws: Never.self, "\(file.path)") { try JSONSerialization.jsonObject(with: file.contents) }
            }
            let tasks = try text(".vscode/tasks.json", of: project)
            #expect(tasks.contains("\"label\": \"Prepare the debug build\""))
            #expect(tasks.contains("\"Pack the cassette\"") == (distribution != .files))
        }
    }

    /// Every combination makes a manifest that SwiftPM reads, and scripts that Python reads.
    @Test func writesAManifestAndScriptsThatParse() async throws {
        let environment = await ToolEnvironment.current()
        let swift = try #require(environment.locate("swift"))
        let python = environment.locate("python3")
        let directory = FileManager.default.temporaryDirectory
            .appendingPathComponent("CreateAppAssistantTests-" + UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: directory) }
        let samples = [
            (Framework.react, true, Distribution.files, false),
            (.plain, false, .cassette, false),
            (.svelte, true, .linked, true),
        ]
        for (index, (framework, typeScript, distribution, hotReload)) in samples.enumerated() {
            var choices = choices(
                framework: framework,
                typeScript: typeScript,
                distribution: distribution,
                hotReload: hotReload
            )
            choices.location = directory.appendingPathComponent("\(index)").path
            let project = generator(choices)
            for file in project.files() {
                let url = project.root.appendingPathComponent(file.path)
                try FileManager.default.createDirectory(
                    at: url.deletingLastPathComponent(),
                    withIntermediateDirectories: true
                )
                try file.contents.write(to: url)
            }
            let (status, output) = try await Command(
                program: swift,
                arguments: ["package", "dump-package"],
                directory: project.root,
                environment: environment
            ).capture(timeout: .seconds(120))
            #expect(status == 0, "\(output)")
            #expect(output.contains("\"name\" : \"MyApp\""), "\(output)")
            if let python {
                let scripts = project.files().filter { $0.path.hasSuffix(".py") }
                    .map { project.root.appendingPathComponent($0.path).path }
                let check = "import ast, sys\nfor path in sys.argv[1:]:\n    ast.parse(open(path, encoding='utf-8').read(), path)\n"
                let (status, output) = try await Command(
                    program: python,
                    arguments: ["-c", check] + scripts,
                    environment: environment
                ).capture()
                #expect(status == 0, "\(output)")
            }
        }
    }
}
