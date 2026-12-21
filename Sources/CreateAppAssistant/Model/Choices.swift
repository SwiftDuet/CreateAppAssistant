import Foundation

/// The frameworks of Vite's templates that the assistant offers, or none, for pages written by hand.
enum Framework: String, Codable, CaseIterable, Sendable {
    /// Plain HTML and JavaScript, written by hand, with no build step.
    case plain
    case vanilla
    case react
    case vue
    case svelte
    case solid
    case preact
    case lit
    case qwik

    /// What people call it.
    var displayName: String {
        switch self {
        case .plain: "plain HTML and JavaScript"
        case .vanilla: "Vanilla"
        case .react: "React"
        case .vue: "Vue"
        case .svelte: "Svelte"
        case .solid: "Solid"
        case .preact: "Preact"
        case .lit: "Lit"
        case .qwik: "Qwik"
        }
    }
}

/// The package manager that makes the frontend's project, installs its dependencies and runs its scripts.
enum PackageManager: String, Codable, CaseIterable, Sendable {
    case npm
    case yarn
    case pnpm
    case bun
    case deno

    /// The command that runs it.
    var program: String {
        rawValue
    }

    /// The program that the assistant looks for to know whether it's installed.
    var tool: ToolID {
        switch self {
        case .npm: .npm
        case .yarn: .yarn
        case .pnpm: .pnpm
        case .bun: .bun
        case .deno: .deno
        }
    }

    /// What to install when it's missing, as a sentence ends: `Install Node.js` for npm, which comes with it.
    var installation: String {
        switch self {
        case .npm: "Install Node.js"
        case .yarn: "Install Yarn"
        case .pnpm: "Install pnpm"
        case .bun: "Install Bun"
        case .deno: "Install Deno"
        }
    }

    /// The command that makes the frontend's project with Vite's template: `create-vite`, which each runs its own way.
    func scaffold(template: String) -> [String] {
        let options = ["FrontendSource", "--template", template, "--no-interactive", "--no-immediate"]
        return switch self {
        case .npm: ["npm", "exec", "--yes", "--", "create-vite@latest"] + options
        case .yarn: ["yarn", "create", "vite"] + options
        case .pnpm: ["pnpm", "create", "vite"] + options
        case .bun: ["bun", "create", "vite"] + options
        case .deno: ["deno", "run", "-A", "npm:create-vite@latest"] + options
        }
    }

    /// The arguments that install the frontend's dependencies, and write its lockfile.
    var install: [String] {
        switch self {
        case .npm: ["install", "--no-fund", "--no-audit"]
        case .yarn, .pnpm, .bun, .deno: ["install"]
        }
    }

    /// The arguments that install the dependencies that the lockfile says, as they are.
    var restore: [String] {
        switch self {
        case .npm: ["ci"]
        // Yarn's two generations spell it differently, and a plain install does what the lockfile says.
        case .yarn: ["install"]
        case .pnpm, .bun: ["install", "--frozen-lockfile"]
        case .deno: ["install", "--frozen"]
        }
    }

    /// The arguments that run one of the `package.json`'s scripts, with other arguments for the script itself.
    func script(_ name: String, passing arguments: [String] = []) -> [String] {
        switch self {
        case .npm:
            // npm takes the options for itself unless `--` tells it to leave them to the script.
            ["run", name] + (arguments.isEmpty ? [] : ["--"] + arguments)
        case .yarn, .pnpm, .bun:
            ["run", name] + arguments
        case .deno:
            ["task", name] + arguments
        }
    }

    /// The file in which it keeps the versions that it installed.
    var lockfile: String {
        switch self {
        case .npm: "package-lock.json"
        case .yarn: "yarn.lock"
        case .pnpm: "pnpm-lock.yaml"
        case .bun: "bun.lock"
        case .deno: "deno.lock"
        }
    }

    /// What the README of the scripts says that it needs.
    var requirement: String {
        switch self {
        case .npm: "Node.js and `npm`"
        case .yarn: "Node.js and `yarn`"
        case .pnpm: "Node.js and `pnpm`"
        case .bun: "`bun`"
        case .deno: "`deno`"
        }
    }
}

/// How the pages reach the application, as SwiftDuet's model project organisation describes them.
enum Distribution: String, Codable, CaseIterable, Sendable {
    /// Loose files in the application's resource bundle.
    case files
    /// A cassette, one file in the application's resource bundle.
    case cassette
    /// A cassette linked statically into the executable.
    case linked
}

/// How a folder for Windows or Linux carries Swift's runtime, as the `Packaging` key of sd-cli bundle's profiles says.
enum Packaging: String, Codable, CaseIterable, Sendable {
    /// Loaded from the system, which must have it.
    case system
    /// Swift's libraries copied beside the executable.
    case copy
    /// Swift's runtime linked into the executable.
    case `static`
    /// The folder of `copy` packed into one executable with wrappe.
    case wrappe
}

/// Which processors a macOS application runs on, as the `Architectures` key of sd-cli bundle's profiles says.
enum MacArchitecture: String, Codable, CaseIterable, Sendable {
    /// One executable for Apple silicon and for Intel, `[arm64, x86_64]`.
    case universal
    /// Apple silicon only, `[arm64]`.
    case appleSilicon
}

/// What kind of application it is, for the App Store's category on macOS and the desktop's menu on Linux.
enum Category: String, Codable, CaseIterable, Sendable {
    case utilities
    case developerTools
    case productivity
    case graphics
    case education
    case games
    case music
    case video

    /// The App Store's category, `LSApplicationCategoryType`.
    var macOS: String {
        switch self {
        case .utilities: "public.app-category.utilities"
        case .developerTools: "public.app-category.developer-tools"
        case .productivity: "public.app-category.productivity"
        case .graphics: "public.app-category.graphics-design"
        case .education: "public.app-category.education"
        case .games: "public.app-category.games"
        case .music: "public.app-category.music"
        case .video: "public.app-category.video"
        }
    }

    /// The categories of the desktop's menu, from freedesktop.org's menu specification.
    var linux: [String] {
        switch self {
        case .utilities: ["Utility"]
        case .developerTools: ["Development"]
        case .productivity: ["Office"]
        case .graphics: ["Graphics"]
        case .education: ["Education"]
        case .games: ["Game"]
        case .music: ["AudioVideo", "Audio"]
        case .video: ["AudioVideo", "Video"]
        }
    }
}

/// The licence of the project's code.
enum Licence: String, Codable, CaseIterable, Sendable {
    case mit
    case apache
    /// No licence: all rights reserved.
    case reserved
}

/// Which agents find SwiftDuet's agent skills in the project: the assistant copies them from SwiftDuet's checkout into
/// the directory that each reads.
enum AgentSkills: String, Codable, CaseIterable, Sendable {
    case none
    /// Claude Code, which reads `.claude/skills`.
    case claudeCode
    /// The agents that read `.agents/skills`, such as Codex, GitHub Copilot, Antigravity and OpenCode.
    case others
    /// Both.
    case both

    /// The directories that the skills are copied into, relative to the project's directory.
    var directories: [String] {
        switch self {
        case .none: []
        case .claudeCode: [".claude/skills"]
        case .others: [".agents/skills"]
        case .both: [".claude/skills", ".agents/skills"]
        }
    }
}

/// Everything that the assistant asks, as the page sends it.
struct Choices: Codable, Equatable, Sendable {
    /// The application's name, which names the package, its executable and its module, so it's a Swift identifier.
    var name: String
    /// The application's identifier, in reverse DNS.
    var appID: String
    /// Who holds the copyright.
    var author: String
    /// The directory in which the project goes.
    var location: String
    /// Whether the project goes in a new directory inside `location`, named after the application, rather than in
    /// `location` itself.
    var createsFolder: Bool
    /// Whether to make the project a git repository, if it isn't inside one already.
    var initialisesGit: Bool
    /// The framework of the frontend, with Vite, or `plain` for pages written by hand.
    var framework: Framework
    /// Whether Vite's template is the TypeScript one, rather than the JavaScript one.
    var typeScript: Bool
    /// The package manager of the frontend, when it has one.
    var packageManager: PackageManager
    /// How the pages reach the application.
    var distribution: Distribution
    /// Whether the application has the `HotReloadable` trait, which shows Vite's development server.
    var hotReload: Bool
    /// The platforms that the application is distributed for.
    var macOS: Bool
    var windows: Bool
    var linux: Bool
    /// Which processors the macOS application runs on.
    var macOSArchitecture: MacArchitecture
    /// How the distributables for Windows and Linux carry Swift's runtime.
    var windowsPackaging: Packaging
    var linuxPackaging: Packaging
    /// What kind of application it is.
    var category: Category
    /// Which agents find SwiftDuet's agent skills in the project.
    var agentSkills: AgentSkills
    /// The licence of the project's code.
    var licence: Licence
    /// Whether the project formats its Swift with swiftformat.
    var swiftFormat: Bool
    /// Whether the project has a configuration for Visual Studio Code.
    var vsCode: Bool
    /// Whether the application reads its command line with Swift Argument Parser, as the executable that
    /// `swift package init --type tool` makes does.
    var argumentParser: Bool
}

extension Choices {
    /// The location as a directory, with a leading `~` expanded to the home directory; `nil` if it isn't absolute, as a
    /// project can't go in the assistant's own directory.
    var locationURL: URL? {
        let path = (location.trimmingCharacters(in: .whitespaces) as NSString).expandingTildeInPath
        guard !path.isEmpty, (path as NSString).isAbsolutePath else {
            return nil
        }
        return URL(fileURLWithPath: path, isDirectory: true)
    }

    /// Whether the frontend is built with Vite.
    var usesVite: Bool {
        framework != .plain
    }

    /// Whether the pages go in a cassette, a file in the bundle or linked into the executable.
    var usesCassette: Bool {
        distribution != .files
    }

    /// Whether the application has the `HotReloadable` trait, which needs Vite's development server.
    var isHotReloadable: Bool {
        usesVite && hotReload
    }

    /// The name of Vite's template, such as `react-ts`, or `nil` without Vite.
    var viteTemplate: String? {
        usesVite ? framework.rawValue + (typeScript ? "-ts" : "") : nil
    }

    /// Whether the code that sd-cli generate generates is TypeScript, which only a frontend with Vite and TypeScript
    /// compiles.
    var emitsTypeScript: Bool {
        usesVite && typeScript
    }
}
