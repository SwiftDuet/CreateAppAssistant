/// A value of JSON whose objects keep the order of their keys, for configuration files that people read, such as Visual
/// Studio Code's.
indirect enum JSONText: Sendable {
    case object([(String, JSONText)])
    case array([JSONText])
    case string(String)
    case bool(Bool)

    /// The value as text, indented by two spaces at each level, with a line end after it.
    var text: String {
        render(indent: "") + "\n"
    }

    /// The value as text, its lines after the first indented by `indent`.
    private func render(indent: String) -> String {
        let inner = indent + "  "
        switch self {
        case let .object(members):
            guard !members.isEmpty else {
                return "{}"
            }
            return "{\n" + members.map { inner + Text.quoted($0.0) + ": " + $0.1.render(indent: inner) }
                .joined(separator: ",\n") + "\n" + indent + "}"
        case let .array(items):
            guard !items.isEmpty else {
                return "[]"
            }
            // Short lists of strings fit on one line.
            if items.allSatisfy({ switch $0 {
            case .string:
                true
            default:
                false
            } }) {
                let line = "[" + items.map { $0.render(indent: inner) }.joined(separator: ", ") + "]"
                if indent.count + line.count <= 100 {
                    return line
                }
            }
            return "[\n" + items.map { inner + $0.render(indent: inner) }.joined(separator: ",\n") + "\n" + indent + "]"
        case let .string(string):
            return Text.quoted(string)
        case let .bool(bool):
            return bool ? "true" : "false"
        }
    }
}
