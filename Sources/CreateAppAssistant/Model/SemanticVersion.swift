/// A version of the form `X.Y.Z`, optionally followed by a pre-release, such as `1.2.0-beta.1`, compared as semantic
/// versioning says.
struct SemanticVersion: Comparable, Hashable, Sendable, CustomStringConvertible {
    let major: Int
    let minor: Int
    let patch: Int
    /// The identifiers after the `-`, such as `["beta", "1"]`; empty for a release.
    let prerelease: [String]

    /// Reads a version such as `1.2.3`, `v1.2.3` or `1.2.3-beta.1`; build metadata after `+` is ignored.
    ///
    /// - Parameter text: The version, as a git tag or a tool prints it.
    /// - Returns: `nil` if the text doesn't start with three numbers, after an optional `v`.
    init?(_ text: String) {
        var rest = Substring(text.trimmingCharacters(in: .whitespacesAndNewlines))
        if rest.first == "v" || rest.first == "V" {
            rest = rest.dropFirst()
        }
        if let plus = rest.firstIndex(of: "+") {
            rest = rest[..<plus]
        }
        let core: Substring
        var prerelease: [String] = []
        if let dash = rest.firstIndex(of: "-") {
            core = rest[..<dash]
            prerelease = rest[rest.index(after: dash)...].split(separator: ".").map(String.init)
            guard !prerelease.isEmpty else {
                return nil
            }
        }
        else {
            core = rest
        }
        let numbers = core.split(separator: ".", omittingEmptySubsequences: false)
        guard numbers.count == 3,
              let major = Int(numbers[0]), let minor = Int(numbers[1]), let patch = Int(numbers[2]),
              major >= 0, minor >= 0, patch >= 0 else {
            return nil
        }
        self.major = major
        self.minor = minor
        self.patch = patch
        self.prerelease = prerelease
    }

    /// Whether it's a pre-release, such as `1.0.0-beta.1`, rather than a release.
    var isPrerelease: Bool {
        !prerelease.isEmpty
    }

    var description: String {
        "\(major).\(minor).\(patch)" + (prerelease.isEmpty ? "" : "-" + prerelease.joined(separator: "."))
    }

    static func < (lhs: SemanticVersion, rhs: SemanticVersion) -> Bool {
        if (lhs.major, lhs.minor, lhs.patch) != (rhs.major, rhs.minor, rhs.patch) {
            return (lhs.major, lhs.minor, lhs.patch) < (rhs.major, rhs.minor, rhs.patch)
        }
        // A release is greater than its pre-releases.
        switch (lhs.prerelease.isEmpty, rhs.prerelease.isEmpty) {
        case (true, true), (true, false):
            return false
        case (false, true):
            return true
        case (false, false):
            break
        }
        for (left, right) in zip(lhs.prerelease, rhs.prerelease) where left != right {
            switch (Int(left), Int(right)) {
            case let (left?, right?):
                return left < right
            case (.some, nil):
                return true
            case (nil, .some):
                return false
            case (nil, nil):
                return left < right
            }
        }
        return lhs.prerelease.count < rhs.prerelease.count
    }

    /// The first version in a text, such as `6.4.2` in `Apple Swift version 6.4.2 (swiftlang-6.4.2.1.9)`: the first run
    /// of digits and full stops with at least one full stop, with `.0` added when it has only two numbers.
    ///
    /// - Parameter text: What a tool printed with `--version`.
    /// - Returns: The version, as printed, or `nil` if there is none.
    static func firstVersion(in text: String) -> String? {
        let characters = Array(text)
        var index = 0
        while index < characters.count {
            guard characters[index].isASCII, characters[index].isNumber else {
                index += 1
                continue
            }
            var end = index
            while end < characters.count, characters[end].isASCII, characters[end].isNumber || characters[end] == "." {
                end += 1
            }
            var candidate = String(characters[index ..< end])
            while candidate.hasSuffix(".") {
                candidate.removeLast()
            }
            if candidate.contains(".") {
                return candidate
            }
            index = end
        }
        return nil
    }
}
