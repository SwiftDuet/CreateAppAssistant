/// The programs that the assistant looks for.
enum ToolID: String, Codable, CaseIterable, Sendable {
    case swift
    case git
    case node
    case npm
    case python
    case vsCode
    case swiftFormat
    case sdgen
    case sdcassette
    case sdbundler

    /// The names of the commands that run it, tried in order.
    var commands: [String] {
        switch self {
        case .swift: ["swift"]
        case .git: ["git"]
        case .node: ["node"]
        case .npm: ["npm"]
        #if os(Windows)
            case .python: ["python", "py", "python3"]
        #else
            case .python: ["python3", "python"]
        #endif
        case .vsCode: ["code"]
        case .swiftFormat: ["swiftformat"]
        case .sdgen: ["sdgen"]
        case .sdcassette: ["sdcassette"]
        case .sdbundler: ["sdbundler"]
        }
    }

    /// Whether it's one of SwiftDuet's tools, whose version must be SwiftDuet's.
    var isSwiftDuetTool: Bool {
        self == .sdgen || self == .sdcassette || self == .sdbundler
    }
}

/// What the assistant found of a program.
enum ToolStatus: String, Codable, Sendable {
    /// Found, and recent enough.
    case ok
    /// Found, but older than it should be: for SwiftDuet's tools, older than the version the project depends on.
    case outdated
    /// Not found.
    case missing
}

/// A program, where it was found and its version.
struct ToolReport: Codable, Equatable, Sendable {
    var id: ToolID
    var status: ToolStatus
    /// The program's file, or `nil` if it wasn't found.
    var path: String?
    /// The version it printed, or `nil` if it printed none.
    var version: String?
}

/// What the assistant found on this machine and on GitHub, which the page shows when it starts.
struct SystemReport: Codable, Equatable, Sendable {
    /// `macOS`, `Windows` or `Linux`.
    var platform: String
    /// The programs, in the order of `ToolID`.
    var tools: [ToolReport]
    /// The latest version of SwiftDuet, from its tags on GitHub, or `nil` if GitHub couldn't be reached.
    var latestSwiftDuet: String?
    /// Why GitHub couldn't be reached.
    var gitHubProblem: String?
    /// The version of SwiftDuet that a new project depends on: the latest, or, without GitHub, the newest that the
    /// assistant knows of.
    var swiftDuetVersion: String
    /// The directory that the location starts with.
    var suggestedLocation: String
    /// The name in git's configuration, which the author starts with, or `nil`.
    var author: String?
}

/// What is at the place where a project would go.
enum TargetState: String, Codable, Sendable {
    /// Nothing: the directory will be created.
    case new
    /// An empty directory.
    case empty
    /// A directory with files in it, where a project can't go.
    case occupied
    /// A file, where a project can't go.
    case file
    /// The location doesn't exist, or isn't a directory.
    case noLocation
    /// The name isn't one an application can have.
    case invalidName
}

/// Where a project would go, and what is there.
struct Target: Codable, Equatable, Sendable {
    /// The project's directory.
    var path: String
    var state: TargetState
    /// The root of the git repository that the directory is inside, or `nil`.
    var repository: String?
}

/// What creating a project does: the files it writes and the commands it runs, which the page shows before it starts.
struct Plan: Codable, Equatable, Sendable {
    /// The project's directory.
    var root: String
    /// The paths of the files, relative to the root, with `/`, sorted.
    var files: [String]
    /// The commands it runs, in order, as they'd be typed in the project's directory.
    var commands: [String]
    /// The version of SwiftDuet that the project depends on.
    var swiftDuetVersion: String
}

/// The steps of creating a project, in order.
enum StepID: String, Codable, CaseIterable, Sendable {
    /// Writes the project's own files.
    case files
    /// Makes the project a git repository.
    case git
    /// Makes the frontend's project with Vite's template, and replaces its demo with the counter.
    case vite
    /// Installs the frontend's dependencies.
    case npm
    /// Resolves the package's dependencies, SwiftDuet among them.
    case resolve
    /// Builds SwiftDuet's tools into `Binaries`.
    case tools
    /// Generates the window's code for the page with sdgen.
    case bridge
}

/// Where a step is.
enum StepStatus: String, Codable, Sendable {
    case pending
    case running
    case done
    case skipped
    case failed
}

/// A step of creating a project.
struct Step: Codable, Equatable, Sendable {
    var id: StepID
    var status: StepStatus
    /// Why it was skipped, or what it did.
    var note: String?
}

/// Where the creation of a project is.
enum CreationState: String, Codable, Sendable {
    case running
    case finished
    case failed
    case cancelled
}

/// The creation of a project, which the page follows.
struct Creation: Codable, Equatable, Sendable {
    /// The project's directory.
    var root: String
    var steps: [Step]
    var state: CreationState
    /// Why it failed, or `nil`.
    var problem: String?
}

/// Lines that programs wrote while a project was created, sent a few at a time.
struct Output: Codable, Equatable, Sendable {
    /// The lines, without their ends, colours or progress bars.
    var lines: [String]
    /// The number of this batch, so that two equal batches are still told apart.
    var sequence: Int
}
