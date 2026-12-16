@testable import CreateAppAssistant
import Foundation
import Testing

/// Creates real projects, with git, Vite's templates from npm and SwiftDuet from GitHub, and builds them: minutes, and
/// the network. Only with CREATE_APP_ASSISTANT_E2E set, as in `CREATE_APP_ASSISTANT_E2E=1 swift test --filter
/// Creation`.
@Suite(.enabled(if: ProcessInfo.processInfo.environment["CREATE_APP_ASSISTANT_E2E"] != nil), .serialized)
struct CreationTests {
    /// The combinations: a framework with TypeScript and a cassette in the bundle, plain pages linked into the
    /// executable with Swift Argument Parser, and loose files with JavaScript.
    static let cases: [(Framework, Bool, Distribution, Bool)] = [
        (.react, true, .cassette, false),
        (.plain, false, .linked, true),
        (.svelte, false, .files, false),
    ]

    @Test(arguments: cases)
    @MainActor
    func createsAProjectThatBuilds(
        framework: Framework,
        typeScript: Bool,
        distribution: Distribution,
        argumentParser: Bool
    ) async throws {
        let location = FileManager.default.temporaryDirectory
            .appendingPathComponent("CreationTests-" + UUID().uuidString)
        try FileManager.default.createDirectory(at: location, withIntermediateDirectories: true)
        defer { try? FileManager.default.removeItem(at: location) }
        var choices = choices(framework: framework, typeScript: typeScript, distribution: distribution, hotReload: true)
        choices.location = location.path
        choices.argumentParser = argumentParser
        let environment = await ToolEnvironment.current()
        let generator = ProjectGenerator(
            choices: choices,
            swiftDuetVersion: SystemCheck.knownSwiftDuetVersion,
            year: 2026,
            icon: Data([0x89])
        )
        let creator = ProjectCreator(
            generator: generator,
            environment: environment,
            alreadyInRepository: false,
            onChange: { _ in },
            log: { print("  │ \($0)") }
        )
        await creator.run()
        #expect(creator.creation.state == .finished, "\(creator.creation)")
        let root = generator.root
        #expect(FileManager.default.fileExists(atPath: root.appendingPathComponent(".git").path))
        #expect(FileManager.default.fileExists(atPath: root.appendingPathComponent(generator.bridgePath).path))
        if framework != .plain {
            let package = try String(
                contentsOf: root.appendingPathComponent("FrontendSource/package.json"),
                encoding: .utf8
            )
            #expect(package.contains("\"name\": \"my-app-frontend\""))
            #expect(!FileManager.default.fileExists(atPath: root.appendingPathComponent("FrontendSource/public").path))
        }

        // What Run.py does before running: the frontend, the cassette, and the build; and the tests.
        let python = try #require(environment.locate("python3"))
        let swift = try #require(environment.locate("swift"))
        func run(_ program: URL, _ arguments: [String]) async throws {
            print("  $ \(program.lastPathComponent) \(arguments.joined(separator: " "))")
            let status = try await Command(
                program: program,
                arguments: arguments,
                directory: root,
                environment: environment
            )
            .run { print("  │ \($0)") }
            #expect(status == 0, "\(program.lastPathComponent) \(arguments.joined(separator: " ")) failed")
        }
        if framework != .plain {
            try await run(python, ["Scripts/BuildFrontend.py"])
        }
        if let pack = generator.packCommand {
            try await run(swift, Array(pack.dropFirst()))
        }
        try await run(swift, ["build"])
        if generator.choices.isHotReloadable {
            try await run(swift, ["build", "--traits", "HotReloadable", "--scratch-path", ".build/HotRun"])
        }
        try await run(swift, ["test"])
    }
}
