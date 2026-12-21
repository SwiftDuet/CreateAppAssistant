import Cassette
import Foundation
import SwiftDuet

/// Controller of the assistant's window, the whole application: it tells the page what it found on the machine, what a
/// set of choices makes, and how the creation of a project goes, and it does what the page asks.
///
/// Its page, in React with Fósforo VFD, is in the cassette `Main.cassette`, in the resource bundle, or comes from
/// Vite's development server with the `HotReloadable` trait (see ``page``).
@Exposed("/FrontendSource/src/bridge/AssistantWindow.ts")
final class AssistantWindow: Window {
    /// What the assistant found on this machine and on GitHub, or `nil` while it looks.
    @Tell var system: SystemReport? = nil
    /// The folder chosen with the folder dialog, for the location's field. Sent each time, even the same one.
    @Tell(emit: .always) var chosenLocation: String? = nil
    /// The creation of a project, from the moment it starts, or `nil` before.
    @Tell var creation: Creation? = nil
    /// The lines that programs write while a project is created, a few at a time.
    @Tell(emit: .always) var output: Output? = nil

    /// The environment of the programs, with the user's `PATH`, once it's known.
    private var environment: ToolEnvironment?
    /// The check of the machine in progress.
    private var checking: Task<Void, Never>?
    /// The creation in progress.
    private var creating: Task<Void, Never>?
    /// Lines of the log not yet sent, and the batches sent so far.
    private var pendingLines: [String] = []
    private var batches = 0
    private var flushing = false

    /// The cassette with the page, in the resource bundle, which `Scripts/Run.py` packs, or `nil` if it isn't there.
    private static let cassette: Cassette? = {
        Bundle.module.url(forResource: "Main", withExtension: "cassette", subdirectory: "Frontend")
            .flatMap { try? Cassette(contentsOf: $0) }
    }()

    /// The window's configuration, with the application's icon, `Icon.png` of the cassette, which Vite copies from
    /// `FrontendSource/public`; macOS ignores it, as it shows the application's icon from its bundle.
    private static var configuration: WindowConfiguration {
        let configuration = WindowConfiguration.normal.resizable(false).backgroundColor("#030504")
        guard let icon = cassette?.contents(at: "Icon.png") else {
            return configuration
        }
        return configuration.icon(png: icon)
    }

    /// The window's page: `index.html` of the cassette, or, with the package's `HotReloadable` trait, Vite's
    /// development server, which `Scripts/HotRun.py` starts.
    override var page: any Page {
        #if HotReloadable
            ExternalPage(url: URL(string: "http://localhost:5173/")!)
        #else
            guard let cassette = Self.cassette else {
                fatalError("Main.cassette is missing from the resource bundle. Run Scripts/Run.py to pack it.")
            }
            return CassettePage(cassette)
        #endif
    }

    init() {
        super.init(
            title: "Create App Assistant",
            size: Size(width: 1000, height: 600),
            position: .center,
            configuration: Self.configuration
        )
        check()
    }

    // MARK: The machine

    /// Looks again at the programs on this machine and at SwiftDuet's latest version.
    @Invocable func check() {
        guard checking == nil else {
            return
        }
        system = nil
        checking = Task {
            let environment: ToolEnvironment
            if let known = self.environment {
                environment = known
            }
            else {
                environment = await ToolEnvironment.current()
                self.environment = environment
            }
            system = await SystemCheck.run(environment: environment)
            checking = nil
        }
    }

    /// Asks for the folder in which the project goes, starting at `current`, and sends it in ``chosenLocation``.
    @Invocable func chooseLocation(current: String) {
        Task {
            let start = URL(fileURLWithPath: (current as NSString).expandingTildeInPath, isDirectory: true)
            let dialog = FileDialog.openDirectory
                .title("Choose project location")
                .buttonLabel("Choose")
                .directory(FileManager.default.fileExists(atPath: start.path) ? start : nil)
            if let url = await present(dialog) {
                chosenLocation = url.path
            }
        }
    }

    // MARK: The project

    /// What is at the place where the project would go.
    @Invocable func inspect(choices: Choices) -> Target {
        TargetInspector.inspect(choices)
    }

    /// What creating the project would do: its files and its commands.
    @Invocable func plan(choices: Choices) -> Plan {
        generator(for: choices, icon: nil).plan()
    }

    /// Creates the project, with the icon that the page drew, a PNG in base64, and sends how it goes in ``creation``
    /// and ``output``.
    @Invocable func create(choices: Choices, icon: String) throws {
        guard creating == nil else {
            return
        }
        let target = TargetInspector.inspect(choices)
        switch target.state {
        case .new, .empty:
            break
        case .occupied:
            throw AssistantError(description: "\(target.path) is not empty.")
        case .file:
            throw AssistantError(description: "A file already exists at \(target.path).")
        case .noLocation:
            throw AssistantError(description: "\(choices.location) is not an existing folder.")
        case .invalidName:
            throw AssistantError(description: "\"\(choices.name)\" is not a valid application name.")
        }
        let generator = generator(for: choices, icon: Data(base64Encoded: icon))
        let environment = environment ?? ToolEnvironment(variables: ProcessInfo.processInfo.environment)
        pendingLines = []
        output = nil
        creating = Task {
            let creator = ProjectCreator(
                generator: generator,
                environment: environment,
                alreadyInRepository: target.repository != nil,
                onChange: { self.creation = $0 },
                log: { line in
                    Task { @MainActor in self.append(line) }
                }
            )
            creation = creator.creation
            await creator.run()
            creating = nil
        }
    }

    /// Stops the creation in progress, ending the program it runs.
    @Invocable func cancel() {
        creating?.cancel()
    }

    /// Closes, once a creation in progress has stopped, so that no program it started, such as npm or a build, goes on
    /// running without the window.
    override func shouldClose() async -> Bool {
        if let creating {
            creating.cancel()
            await creating.value
        }
        return true
    }

    /// Forgets the last creation, to start another.
    @Invocable func reset() {
        guard creating == nil else {
            return
        }
        creation = nil
        output = nil
    }

    /// Shows the project's directory in the Finder, Windows's Explorer or the desktop's file manager.
    @Invocable func reveal() {
        guard let root = creation?.root else {
            return
        }
        #if os(macOS)
            launch("/usr/bin/open", [root])
        #elseif os(Windows)
            launch("explorer.exe", [root])
        #else
            launch("xdg-open", [root])
        #endif
    }

    /// Opens the project in Visual Studio Code.
    @Invocable func openInEditor() {
        guard let root = creation?.root,
              let code = system?.tools.first(where: { $0.id == .vsCode })?.path else {
            return
        }
        launch(code, [root])
    }

    // MARK: Helpers

    /// The generator of a project, with the version of SwiftDuet found and this year.
    private func generator(for choices: Choices, icon: Data?) -> ProjectGenerator {
        .init(
            choices: choices,
            swiftDuetVersion: system?.swiftDuetVersion ?? SystemCheck.knownSwiftDuetVersion,
            year: Calendar.current.component(.year, from: Date()),
            icon: icon
        )
    }

    /// Starts a program without waiting for it, by its path or by its name on the `PATH`.
    private func launch(_ program: String, _ arguments: [String]) {
        let environment = environment ?? ToolEnvironment(variables: ProcessInfo.processInfo.environment)
        guard let url = program.contains("/") || program.contains("\\")
            ? URL(fileURLWithPath: program)
            : environment.locate(program) else {
            return
        }
        Task {
            _ = try? await Command(program: url, arguments: arguments, environment: environment).run { _ in }
        }
    }

    /// Adds a line to the log, which goes to the page with the others of the next tenth of a second.
    private func append(_ line: String) {
        pendingLines.append(line)
        guard !flushing else {
            return
        }
        flushing = true
        Task {
            try? await Task.sleep(for: .milliseconds(100))
            batches += 1
            output = Output(lines: pendingLines, sequence: batches)
            pendingLines = []
            flushing = false
        }
    }
}

/// Why the page's request can't be done, which the page shows.
struct AssistantError: Error, CustomStringConvertible {
    let description: String
}
