import Foundation

/// The files that new projects start with, in the resource bundle's `Starters` directory: the licences, swiftformat's
/// options, the pages written by hand, and the counter of each of Vite's templates.
///
/// Their text may have placeholders, which ``text(_:for:)`` replaces: `{{AppName}}`, the application's name, and
/// `{{WindowFile}}`, the path of the window's Swift file.
enum Starters {
    /// The directory of the starters in the resource bundle.
    static var directory: URL {
        guard let url = Bundle.module.url(forResource: "Starters", withExtension: nil) else {
            fatalError("The resource bundle has no Starters directory.")
        }
        return url
    }

    /// The text of a starter, as it is.
    ///
    /// - Parameter path: Its path in `Starters`, with `/`.
    static func text(_ path: String) -> String {
        let url = directory.appendingPathComponent(path)
        guard let text = try? String(contentsOf: url, encoding: .utf8) else {
            fatalError("The starter \(path) isn't in the resource bundle.")
        }
        return text
    }

    /// The text of a starter, with its placeholders replaced for a project.
    static func text(_ path: String, for project: ProjectGenerator) -> String {
        fill(text(path), for: project)
    }

    /// Replaces the placeholders of a starter's text.
    static func fill(_ text: String, for project: ProjectGenerator) -> String {
        text.replacingOccurrences(of: "{{AppName}}", with: project.name)
            .replacingOccurrences(of: "{{WindowFile}}", with: "\(project.swiftDirectory)/MainWindow.swift")
    }

    /// Every file in a directory of starters and its subdirectories, with its placeholders replaced, its path relative
    /// to that directory, sorted by path.
    static func files(in path: String, for project: ProjectGenerator) -> [GeneratedFile] {
        let base = directory.appendingPathComponent(path, isDirectory: true).standardizedFileURL
        guard let enumerator = FileManager.default.enumerator(
            at: base,
            includingPropertiesForKeys: [.isRegularFileKey],
            options: [.skipsHiddenFiles]
        ) else {
            fatalError("The starters of \(path) aren't in the resource bundle.")
        }
        var files: [GeneratedFile] = []
        for case let url as URL in enumerator {
            guard (try? url.resourceValues(forKeys: [.isRegularFileKey]))?.isRegularFile == true,
                  let text = try? String(contentsOf: url, encoding: .utf8) else {
                continue
            }
            let components = url.standardizedFileURL.pathComponents.dropFirst(base.pathComponents.count)
            files.append(GeneratedFile(components.joined(separator: "/"), fill(text, for: project)))
        }
        return files.sorted { $0.path < $1.path }
    }
}
