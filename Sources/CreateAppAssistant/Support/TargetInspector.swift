import Foundation

/// Looks at the place where a project would go: whether it can go there, and whether it's inside a git repository.
enum TargetInspector {
    /// Names that an application can't have, because a target or a directory of the project has them already.
    static let reservedNames: Set<String> = [
        "Frontend",
        "FrontendCassette",
        "FrontendSource",
        "SDBundlerMailbox",
        "SwiftDuet",
        "Cassette",
        "Foundation",
        "Testing",
        "Tests",
        "Scripts",
        "Sources",
        "Swift",
    ]

    /// Whether a name can be an application's: a Swift identifier of ASCII letters, digits and `_`, starting with a
    /// letter, that no target of the project has.
    static func isValidName(_ name: String) -> Bool {
        guard let first = name.unicodeScalars.first, first.isASCII, CharacterSet.letters.contains(first),
              name.unicodeScalars.allSatisfy({ $0.isASCII && (CharacterSet.alphanumerics.contains($0) || $0 == "_") }) else {
            return false
        }
        return name.count <= 64 && !reservedNames.contains(name)
    }

    /// What is at the place where a project would go, for the choices of the page.
    static func inspect(_ choices: Choices) -> Target {
        guard let location = choices.locationURL else {
            return .init(path: choices.location, state: isValidName(choices.name) ? .noLocation : .invalidName)
        }
        let root = choices.createsFolder && !choices.name.isEmpty
            ? location.appendingPathComponent(choices.name, isDirectory: true)
            : location
        let state: TargetState = if !isValidName(choices.name) {
            .invalidName
        }
        else if !isDirectory(location) {
            .noLocation
        }
        else {
            Self.state(of: root)
        }
        return .init(path: root.path, state: state, repository: repository(containing: root)?.path)
    }

    /// What is at a path.
    static func state(of url: URL) -> TargetState {
        var isDirectory: ObjCBool = false
        guard FileManager.default.fileExists(atPath: url.path, isDirectory: &isDirectory) else {
            return .new
        }
        guard isDirectory.boolValue else {
            return .file
        }
        let contents = (try? FileManager.default.contentsOfDirectory(atPath: url.path)) ?? []
        // The Finder's and Windows's own files don't count.
        let ignored: Set = [".DS_Store", "Thumbs.db", "desktop.ini"]
        return contents.allSatisfy { ignored.contains($0) } ? .empty : .occupied
    }

    /// The root of the git repository that a path is in, or would be in once created: the nearest directory, from the
    /// path up, with a `.git` in it.
    static func repository(containing url: URL) -> URL? {
        var directory = url.standardizedFileURL
        while true {
            if FileManager.default.fileExists(atPath: directory.appendingPathComponent(".git").path) {
                return directory
            }
            let parent = directory.deletingLastPathComponent()
            if parent.path == directory.path {
                return nil
            }
            directory = parent
        }
    }

    /// Whether a path is a directory.
    private static func isDirectory(_ url: URL) -> Bool {
        var isDirectory: ObjCBool = false
        return FileManager.default.fileExists(atPath: url.path, isDirectory: &isDirectory) && isDirectory.boolValue
    }
}
