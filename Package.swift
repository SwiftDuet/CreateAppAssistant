// swift-tools-version: 6.4

import PackageDescription

let swiftSettings: [SwiftSetting] = [
    .enableUpcomingFeature("ApproachableConcurrency"),
]

let package = Package(
    name: "CreateAppAssistant",
    platforms: [.macOS(.v14)],
    traits: [
        .trait(
            name: "HotReloadable",
            description: """
            Shows the frontend from Vite's development server, at http://localhost:5173, rather than from the cassette, \
            so that it updates as it's edited, with Vite's hot module replacement. Scripts/HotRun.py starts both.
            """
        ),
    ],
    dependencies: [
        .package(url: "https://github.com/SwiftDuet/SwiftDuet.git", from: "0.6.0"),
    ],
    targets: [
        // The application's identity, which sd-cli bundle writes into AppIdentity.swift as Distribute.yaml's profile
        // says.
        .target(name: "SDBundlerMailbox"),
        .executableTarget(
            name: "CreateAppAssistant",
            dependencies: [
                "SDBundlerMailbox",
                .product(name: "SwiftDuet", package: "SwiftDuet"),
                .product(name: "Cassette", package: "SwiftDuet"),
            ],
            // Frontend: Main.cassette, the page of FrontendSource as Scripts/BuildFrontend.py builds it into
            // Sources/Frontend and Scripts/Run.py packs it; it isn't committed. Starters: the files that the projects
            // the assistant makes start with.
            resources: [.copy("Frontend"), .copy("Starters")],
            swiftSettings: swiftSettings
        ),
        .testTarget(
            name: "CreateAppAssistantTests",
            dependencies: ["CreateAppAssistant"],
            swiftSettings: swiftSettings
        ),
    ]
)
