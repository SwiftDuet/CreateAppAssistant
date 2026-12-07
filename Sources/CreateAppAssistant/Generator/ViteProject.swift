import Foundation

/// What the assistant changes in the frontend's project that Vite's template made: the demo goes, the counter comes,
/// and the configuration sends the pages where the application finds them.
enum ViteProject {
    /// What the template has that the counter replaces: its demo, its images and its own documents.
    static let replaced = ["src", "public", "README.md", ".vscode", "index.html"]

    /// The options that the configuration gets, inside `defineConfig({…})`, in the style of Vite's templates.
    ///
    /// - Parameter project: The project, which says where the pages go.
    static func options(for project: ProjectGenerator) -> String {
        let destination = project.choices.usesCassette
            ? "which Scripts/Run.py packs into the cassette"
            : "which the Swift package copies into its resources"
        let comment = Text.comment(
            "The pages go into ../\(project.pagesDirectory), \(destination). Vite doesn't empty that directory, because "
                + "that would remove its .gitignore: Scripts/BuildFrontend.py does, keeping the .gitignore.",
            prefix: "  // "
        )
        let server = Text.comment(
            "`npm run dev` serves the pages at http://localhost:5173"
                + (project.choices.isHotReloadable
                    ? ", which the application shows with its HotReloadable trait, on that port and no other."
                    : ", on that port and no other."),
            prefix: "  // "
        )
        return comment + """
          base: './',
          build: {
            outDir: '../\(project.pagesDirectory)',
            emptyOutDir: false,
            // The licences of the packages that the pages bundle, which go with them.
            license: { fileName: 'Licenses.md' },
          },
        
        """ + server + """
          server: {
            host: 'localhost',
            port: 5173,
            strictPort: true,
          },
        
        """
    }

    /// The configuration of Vite with the options of ``options(for:)``: the template's own, with the options added
    /// first inside `defineConfig({`, or a new one if the template has none or if its configuration isn't of that form.
    ///
    /// - Parameters:
    ///   - existing: The template's configuration, or `nil` if it has none.
    ///   - project: The project.
    /// - Returns: The configuration's text.
    static func configuration(_ existing: String?, for project: ProjectGenerator) -> String {
        let options = options(for: project)
        if let existing, let range = existing.range(of: "defineConfig({\n") {
            var text = existing
            text.insert(contentsOf: options, at: range.upperBound)
            return text
        }
        return """
        import { defineConfig } from 'vite'
        
        // https://vite.dev/config/
        export default defineConfig({
        \(options)})
        
        """
    }

    /// The template's `package.json`, named after the application, with a description, its other keys as they are.
    ///
    /// - Parameters:
    ///   - data: The template's `package.json`.
    ///   - project: The project.
    /// - Returns: The new `package.json`, or `nil` if the template's isn't an object of JSON.
    static func packageJSON(_ data: Data, for project: ProjectGenerator) -> Data? {
        // The keys keep their order: only the values of "name" and "description" change, in the text itself.
        guard var text = String(data: data, encoding: .utf8),
              (try? JSONSerialization.jsonObject(with: data)) is [String: Any],
              let nameRange = text.range(of: #""name": "[^"]*""#, options: .regularExpression) else {
            return nil
        }
        let description = "The page of \(project.name)'s window. It shows the count that Swift sends and asks to "
            + "change it."
        var replacement = "\"name\": \(Text.quoted(project.npmPackageName))"
        if !text.contains("\"description\"") {
            replacement += ",\n  \"description\": \(Text.quoted(description))"
        }
        text.replaceSubrange(nameRange, with: replacement)
        return Data(text.utf8)
    }
}
