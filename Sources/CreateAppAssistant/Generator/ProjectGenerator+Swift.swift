extension ProjectGenerator {
    /// The version of Swift Argument Parser that the project depends on, from: this one.
    static let argumentParserVersion = "1.8.2"

    // MARK: Package.swift

    /// `Package.swift`: the application's executable, the identity's target, the cassette's target if the pages are
    /// linked into the executable, the tests, and SwiftDuet.
    var packageManifest: String {
        let cassette = choices
            .usesCassette ? [#"                .product(name: "Cassette", package: "SwiftDuet"),"#] : []
        let linkedTarget: [String] = choices.distribution == .linked ? [
            "        // C target embedding Main.cassette (packed from Sources/Frontend by Scripts/Run.py) into the executable.",
            "        // Generated cassette files are gitignored—pack the cassette before building.",
            "        .target(",
            #"            name: "FrontendCassette","#,
            "            dependencies: [",
            #"                .product(name: "Cassette", package: "SwiftDuet"),"#,
            "            ]",
            "        ),",
        ] : []
        let resources: [String] = switch choices.distribution {
        case .files:
            [
                choices.usesVite
                    ? "            // Compiled frontend assets built from FrontendSource by Scripts/BuildFrontend.py."
                    : "            // Static frontend pages and generated JavaScript window bindings.",
                #"            resources: [.copy("Frontend")],"#,
            ]
        case .cassette:
            [
                "            // Main.cassette packed from Sources/Frontend by Scripts/Run.py (gitignored).",
                #"            resources: [.copy("Frontend")],"#,
            ]
        case .linked:
            []
        }
        let argumentParserProduct = #".product(name: "ArgumentParser", package: "swift-argument-parser"),"#
        let argumentParser = choices.argumentParser ? ["                " + argumentParserProduct] : []
        let source = choices.usesCassette ? "the cassette" : "the resource bundle"
        let traits: [String] = choices.isHotReloadable ? [
            "    traits: [",
            "        .trait(",
            #"            name: "HotReloadable","#,
            #"            description: """"#,
            "            Loads the frontend from Vite's dev server (http://localhost:5173) instead of \\",
            "            \(source) for live hot module replacement. Run Scripts/HotRun.py to start both.",
            #"            """"#,
            "        ),",
            "    ],",
        ] : []
        return Text.lines([
            "// swift-tools-version: 6.4",
            "",
            "import PackageDescription",
            "",
            "let swiftSettings: [SwiftSetting] = [",
            #"    .enableUpcomingFeature("ApproachableConcurrency"),"#,
            "]",
            "",
            "let package = Package(",
            "    name: \(Text.quoted(name)),",
            "    platforms: [.macOS(.v14)],",
        ] + traits + [
            "    dependencies: [",
            #"        .package(url: "https://github.com/SwiftDuet/SwiftDuet.git", from: "\#(swiftDuetVersion)"),"#,
        ] + (choices.argumentParser ? [
            #"        .package(url: "https://github.com/apple/swift-argument-parser.git", from: "\#(Self.argumentParserVersion)"),"#,
        ] : []) + [
            "    ],",
            "    targets: [",
        ] + linkedTarget + [
            "        // Application metadata populated into AppIdentity.swift by sd-cli bundle.",
            #"        .target(name: "SDBundlerMailbox"),"#,
            "        .executableTarget(",
            "            name: \(Text.quoted(name)),",
            "            dependencies: [",
            #"                "SDBundlerMailbox","#,
            #"                .product(name: "SwiftDuet", package: "SwiftDuet"),"#,
        ] + argumentParser + cassette
            + (choices.distribution == .linked ? [#"                "FrontendCassette","#] : []) + [
            "            ],",
        ] + resources + [
            "            swiftSettings: swiftSettings",
            "        ),",
            "        .testTarget(",
            "            name: \(Text.quoted(name + "Tests")),",
        ] + (choices.argumentParser ? [
            "            dependencies: [",
            "                \(Text.quoted(name)),",
            "                " + argumentParserProduct,
            "            ],",
        ] : [
            "            dependencies: [\(Text.quoted(name))],",
        ]) + [
            "            swiftSettings: swiftSettings",
            "        ),",
            "    ]",
            ")",
        ])
    }

    // MARK: The application

    /// `App.swift`: the delegate, which opens the main window, and `main`, or with Swift Argument Parser the command,
    /// which reads the command line and starts the application.
    var appSource: String {
        if choices.argumentParser {
            return commandSource
        }
        return """
        import SwiftDuet
        
        /// Application delegate: opens the main window at launch and exits when it closes.
        @MainActor
        final class AppDelegate: DesktopDelegate {
            let window = MainWindow()
        
            func didFinishLaunching() {
                Desktop.shared.attach(window)
            }
        }
        
        @main
        struct \(name) {
            @MainActor
            static func main() {
                Desktop.shared.delegate = AppDelegate()
                Desktop.shared.run()
            }
        }
        
        """
    }

    /// `App.swift` with Swift Argument Parser: the delegate, and the command, which reads the command line as the
    /// executable that `swift package init --type tool` makes does, and starts the application with what it says.
    private var commandSource: String {
        """
        import ArgumentParser
        import SDBundlerMailbox
        import SwiftDuet
        
        /// Application delegate: opens the main window at launch and exits when it closes.
        @MainActor
        final class AppDelegate: DesktopDelegate {
            let window: MainWindow
        
            init(count: Int) {
                window = MainWindow(count: count)
            }
        
            func didFinishLaunching() {
                Desktop.shared.attach(window)
            }
        }
        
        /// Command-line entry point powered by Swift Argument Parser (`--help` lists options; `--version` prints the
        /// app version from AppIdentity).
        @main
        struct \(name): ParsableCommand {
            static let configuration = CommandConfiguration(
                abstract: "A desktop window displaying a Swift-backed counter.",
                version: AppIdentity.version
            )
        
            @Option(help: "Initial value for the counter.")
            var count = 0
        
            /// Parses command-line arguments, stripping the `-psn_...` flag macOS passes when launched from Finder.
            static func main() {
                main(CommandLine.arguments.dropFirst().filter { !$0.hasPrefix("-psn_") })
            }
        
            /// Starts the SwiftDuet event loop on the main actor.
            func run() {
                MainActor.assumeIsolated {
                    Desktop.shared.delegate = AppDelegate(count: count)
                    Desktop.shared.run()
                }
            }
        }
        
        """
    }

    /// `MainWindow.swift`: the window, its page, and the counter that its page shows and changes.
    var windowSource: String {
        let imports = (choices.usesCassette ? ["import Cassette"] : []) + ["import Foundation", "import SwiftDuet"]
        let page: [String]
        let pageDocumentation: String
        switch choices.distribution {
        case .files:
            pageDocumentation = "`index.html` from the target's bundled `Frontend/` directory"
            page = [
                #"LocalPage(index: Bundle.module.url(forResource: "index", withExtension: "html", subdirectory: "Frontend")!)"#,
            ]
        case .cassette:
            pageDocumentation = "`index.html` inside the bundled `Main.cassette` archive"
            page = ["CassettePage(Self.cassette)"]
        case .linked:
            pageDocumentation = "`index.html` inside the embedded `Main` cassette"
            page = [#"CassettePage(embedded: "Main")"#]
        }
        var pageLines: [String]
        if choices.isHotReloadable {
            pageLines = [
                "        #if HotReloadable",
                #"            ExternalPage(url: URL(string: "http://localhost:5173/")!)"#,
            ]
            pageLines += ["        #else"] + page.map { "            " + $0 } + ["        #endif"]
        }
        else {
            pageLines = page.map { "        " + $0 }
        }
        let hotReload = choices.isHotReloadable
            ? [
                "    ///",
                "    /// When built with the `HotReloadable` trait (via `Scripts/HotRun.py`), loads directly from Vite's",
                "    /// development server for live hot module replacement.",
            ]
            : []
        let cassette: [String] = choices.distribution == .cassette ? [
            "    /// Frontend cassette bundled in `Bundle.module` (packed by `Scripts/Run.py`).",
            "    private static let cassette: Cassette = {",
            #"        guard let url = Bundle.module.url(forResource: "Main", withExtension: "cassette", subdirectory: "Frontend"),"#,
            "              let cassette = try? Cassette(contentsOf: url)",
            "        else {",
            #"            fatalError("Main.cassette is missing from the resource bundle. Run Scripts/Run.py to pack it.")"#,
            "        }",
            "        return cassette",
            "    }()",
            "",
        ] : []
        return Text.lines(imports + [
            "",
            "/// Main application window hosting a Swift-backed counter. The frontend renders `count` and invokes `up()`",
            "/// or `down()` when the user clicks ▲ or ▼.",
            "@Exposed(\(Text.quoted(exposedPath)))",
            "final class MainWindow: Window {",
            "    /// Current counter value published to the frontend.",
            choices.argumentParser ? "    @Tell var count: Int" : "    @Tell var count = 0",
            "",
            choices.argumentParser ? "    private var counter: Counter" : "    private var counter = Counter()",
            "",
        ] + cassette + [
            "    /// Serves \(pageDocumentation).",
        ] + hotReload + [
            "    override var page: any Page {",
        ] + pageLines + [
            "    }",
            "",
        ] + (choices.argumentParser ? [
            "    /// - Parameter count: Initial counter value supplied via the command line.",
            "    init(count: Int) {",
            "        counter = Counter(value: count)",
            "        self.count = count",
        ] : [
            "    init() {",
        ]) + [
            "        super.init(title: \(Text.quoted(name)), size: Size(width: 480, height: 320))",
            "    }",
            "",
            "    /// Increments the counter by one.",
            "    @Invocable func up() {",
            "        counter.up()",
            "        count = counter.value",
            "    }",
            "",
            "    /// Decrements the counter by one.",
            "    @Invocable func down() {",
            "        counter.down()",
            "        count = counter.value",
            "    }",
            "}",
        ])
    }

    /// `Counter.swift`: the model, which the tests try. With Swift Argument Parser, it starts at the count that the
    /// command line gives.
    var counterSource: String {
        let start = choices.argumentParser ? """
            
                /// A count that starts at `value`.
                init(value: Int = 0) {
                    self.value = value
                }
            
            """ : ""
        return """
        /// A count that goes up and down by one.
        struct Counter: Equatable {
            /// The count.
            private(set) var value = 0
        \(start)
            /// Counts one up.
            mutating func up() {
                value += 1
            }
        
            /// Counts one down.
            mutating func down() {
                value -= 1
            }
        }
        
        """
    }

    /// `CounterTests.swift`, with swift-testing; with Swift Argument Parser, also what the command line gives.
    var testsSource: String {
        let imports = choices.argumentParser ? "import ArgumentParser\n" : ""
        let start = choices.argumentParser ? """
            
                @Test func startsAtTheCountGiven() {
                    #expect(Counter(value: 5).value == 5)
                }
            
            """ : ""
        let command = choices.argumentParser ? """
            
            struct CommandTests {
                @Test func startsAtZeroWithoutArguments() throws {
                    #expect(try \(name).parse([]).count == 0)
                }
            
                @Test func readsTheCount() throws {
                    #expect(try \(name).parse(["--count", "7"]).count == 7)
                }
            
                @Test func refusesACountThatIsNotANumber() {
                    #expect(throws: (any Error).self) {
                        try \(name).parse(["--count", "three"])
                    }
                }
            }
            
            """ : ""
        return """
        \(imports)@testable import \(name)
        import Testing
        
        struct CounterTests {
            @Test func startsAtZero() {
                #expect(Counter().value == 0)
            }
        \(start)
            @Test func countsUpAndDown() {
                var counter = Counter()
                counter.up()
                counter.up()
                counter.down()
                #expect(counter.value == 1)
            }
        
            @Test func goesBelowZero() {
                var counter = Counter()
                counter.down()
                #expect(counter.value == -1)
            }
        }
        \(command)
        """
    }

    /// `AppIdentity.swift`, as sd-cli bundle writes it, so that the package compiles before the first distributable.
    var appIdentity: String {
        let copyright = choices.author.isEmpty ? "nil" : Text.quoted("© \(year) \(choices.author)")
        let profile = profiles.first ?? "Mac"
        return """
        // swiftformat:disable fileHeader
        
        // Generated by sd-cli bundle. Do not edit or delete this file: sd-cli bundle overwrites it on each
        // packaging run, and targets importing SDBundlerMailbox require it to compile.
        
        /// Build metadata populated from the `\(profile)` profile in `Distribute.yaml`.
        ///
        /// Regenerated automatically whenever `sd-cli bundle` runs—update `Distribute.yaml` rather than editing here.
        public struct AppIdentity: Sendable {
            /// Reverse-DNS application identifier.
            public static let appID = \(Text.quoted(choices.appID))
            /// User-visible application name.
            public static let name = \(Text.quoted(name))
            /// Full version string.
            public static let version = "1.0.0"
            /// Semantic numeric version (`MAJOR.MINOR.PATCH`).
            public static let numericVersion = "1.0.0"
            /// Optional build number.
            public static let buildNumber: Int? = nil
            /// Optional copyright notice.
            public static let copyright: String? = \(copyright)
            /// Name of the `Distribute.yaml` profile used to build this artifact.
            public static let profile = \(Text.quoted(profile))
        }
        
        """
    }
}
