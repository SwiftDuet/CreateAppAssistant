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
            "        // The cassette target: Main.cassette, the pages of Sources/Frontend, which Scripts/Run.py packs, and",
            "        // Main.cassette.c, which embeds it in the executable. Neither is committed: pack the cassette before",
            "        // building.",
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
                    ? "            // The pages, which Scripts/BuildFrontend.py compiles from FrontendSource with Vite."
                    : "            // The pages, and the JavaScript that sd-cli generate generates for the window.",
                #"            resources: [.copy("Frontend")],"#,
            ]
        case .cassette:
            [
                "            // Main.cassette, the pages of Sources/Frontend, which Scripts/Run.py packs; it isn't committed.",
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
            "            Shows the frontend from Vite's development server, at http://localhost:5173, rather than from \\",
            "            \(source), so that it updates as it's edited, with Vite's hot module replacement. Scripts/HotRun.py \\",
            "            starts both.",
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
            "        // The application's identity, which sd-cli bundle writes into AppIdentity.swift as Distribute.yaml's",
            "        // profile says.",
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
        
        /// The application: it opens the main window when it starts, and ends when the window closes.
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
        
        /// The application: it opens the main window when it starts, and ends when the window closes.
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
        
        /// The command line, which Swift Argument Parser reads: `--help` describes it, and `--version` prints the
        /// version of the profile that made the distributable.
        @main
        struct \(name): ParsableCommand {
            static let configuration = CommandConfiguration(
                abstract: "A window with a counter.",
                version: AppIdentity.version
            )
        
            @Option(help: "The count that the counter starts at.")
            var count = 0
        
            /// Reads the command line, without the -psn_… argument that macOS may give an application opened from the
            /// Finder, and runs the command.
            static func main() {
                main(CommandLine.arguments.dropFirst().filter { !$0.hasPrefix("-psn_") })
            }
        
            /// Starts the application, which runs until it ends. Swift Argument Parser calls it on the main thread.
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
            pageDocumentation = "index.html, in the resource bundle's Frontend directory"
            page = [
                #"LocalPage(index: Bundle.module.url(forResource: "index", withExtension: "html", subdirectory: "Frontend")!)"#,
            ]
        case .cassette:
            pageDocumentation = "index.html of the cassette Main.cassette, in the resource bundle"
            page = ["CassettePage(Self.cassette)"]
        case .linked:
            pageDocumentation = "index.html of the cassette Main, linked into the executable"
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
                "    /// With the package's `HotReloadable` trait, it's Vite's development server instead, which",
                "    /// `Scripts/HotRun.py` starts, and which updates the page as its files change.",
            ]
            : []
        let cassette: [String] = choices.distribution == .cassette ? [
            "    /// The cassette with the pages, in the resource bundle, which `Scripts/Run.py` packs.",
            "    private static let cassette: Cassette = {",
            #"        guard let url = Bundle.module.url(forResource: "Main", withExtension: "cassette", subdirectory: "Frontend"),"#,
            "              let cassette = try? Cassette(contentsOf: url)",
            "        else {",
            #"            fatalError("Main.cassette isn't in the resource bundle: Scripts/Run.py packs it.")"#,
            "        }",
            "        return cassette",
            "    }()",
            "",
        ] : []
        return Text.lines(imports + [
            "",
            "/// Controller of the main window, which shows a counter. The count lives here, in Swift: the page shows it, and",
            "/// asks to change it with its ▲ and ▼ buttons.",
            "@Exposed(\(Text.quoted(exposedPath)))",
            "final class MainWindow: Window {",
            "    /// The count, which the page shows.",
            choices.argumentParser ? "    @Tell var count: Int" : "    @Tell var count = 0",
            "",
            choices.argumentParser ? "    private var counter: Counter" : "    private var counter = Counter()",
            "",
        ] + cassette + [
            "    /// The window's page: \(pageDocumentation).",
        ] + hotReload + [
            "    override var page: any Page {",
        ] + pageLines + [
            "    }",
            "",
        ] + (choices.argumentParser ? [
            "    /// - Parameter count: The count that the counter starts at, which the command line gives.",
            "    init(count: Int) {",
            "        counter = Counter(value: count)",
            "        self.count = count",
        ] : [
            "    init() {",
        ]) + [
            "        super.init(title: \(Text.quoted(name)), size: Size(width: 480, height: 320))",
            "    }",
            "",
            "    /// Counts one up.",
            "    @Invocable func up() {",
            "        counter.up()",
            "        count = counter.value",
            "    }",
            "",
            "    /// Counts one down.",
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
        
        // This file is generated by sd-cli bundle. Don't change or delete it: sd-cli bundle writes it again every time
        // it makes a distributable, so changes to it are lost, and what imports SDBundlerMailbox needs it to compile.
        
        /// The application's identity, as the profile \(profile) of the configuration file gives it.
        ///
        /// sd-cli bundle writes this file every time it makes a distributable, so changes to it are lost: change the
        /// profile instead.
        public struct AppIdentity: Sendable {
            /// The application's identifier, in reverse DNS.
            public static let appID = \(Text.quoted(choices.appID))
            /// The application's name, as people see it.
            public static let name = \(Text.quoted(name))
            /// The whole version.
            public static let version = "1.0.0"
            /// The version's three numbers, `X.Y.Z`.
            public static let numericVersion = "1.0.0"
            /// The build number, or `nil`.
            public static let buildNumber: Int? = nil
            /// The copyright notice, or `nil`.
            public static let copyright: String? = \(copyright)
            /// The profile that made the distributable.
            public static let profile = \(Text.quoted(profile))
        }
        
        """
    }
}
