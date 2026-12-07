/// Helpers for the text of the files that the assistant writes.
enum Text {
    /// The widest line of the files it writes, as SwiftDuet's own files have.
    static let width = 120

    /// Wraps text into comment lines, each starting with `prefix` and at most ``width`` characters long, with a line
    /// end after each.
    ///
    /// - Parameters:
    ///   - text: The comment, as one paragraph.
    ///   - prefix: What starts each line, such as `# ` or `// `.
    ///   - width: The widest line.
    /// - Returns: The lines, each ending with `\n`.
    static func comment(_ text: String, prefix: String = "# ", width: Int = Text.width) -> String {
        wrap(text, width: width - prefix.count).map { prefix + $0 + "\n" }.joined()
    }

    /// Wraps text into lines of at most `width` characters, breaking at spaces; a word longer than a line has a line of
    /// its own.
    static func wrap(_ text: String, width: Int) -> [String] {
        var lines: [String] = []
        var line = ""
        for word in text.split(separator: " ", omittingEmptySubsequences: true) {
            if line.isEmpty {
                line = String(word)
            }
            else if line.count + 1 + word.count <= width {
                line += " " + word
            }
            else {
                lines.append(line)
                line = String(word)
            }
        }
        if !line.isEmpty {
            lines.append(line)
        }
        return lines
    }

    /// Joins lines with line ends, leaving out the `nil` ones, with a line end after the last.
    static func lines(_ lines: [String?]) -> String {
        lines.compactMap(\.self).joined(separator: "\n") + "\n"
    }

    /// A string as a literal of Swift, JSON or JavaScript, in double quotes, with `"` and `\` escaped.
    static func quoted(_ text: String) -> String {
        var result = "\""
        for character in text {
            switch character {
            case "\"": result += "\\\""
            case "\\": result += "\\\\"
            case "\n": result += "\\n"
            case "\t": result += "\\t"
            default: result.append(character)
            }
        }
        return result + "\""
    }
}
