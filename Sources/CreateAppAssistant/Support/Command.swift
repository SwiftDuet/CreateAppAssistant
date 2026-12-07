import Foundation
#if canImport(Glibc)
    import Glibc
#elseif canImport(Musl)
    import Musl
#endif

/// Why a program couldn't be run to its end.
struct CommandError: Error, CustomStringConvertible {
    let description: String
}

/// A program that the assistant runs, with its arguments, its directory and its environment.
struct Command: Sendable {
    var program: URL
    var arguments: [String]
    /// The directory it runs in, or `nil` for the assistant's.
    var directory: URL?
    var environment: ToolEnvironment

    init(program: URL, arguments: [String], directory: URL? = nil, environment: ToolEnvironment) {
        self.program = program
        self.arguments = arguments
        self.directory = directory
        self.environment = environment
    }

    /// The command as it would be typed, for the log.
    var commandLine: String {
        ([program.lastPathComponent] + arguments).map { $0.contains(" ") ? "\"\($0)\"" : $0 }.joined(separator: " ")
    }

    /// Runs the program, sending each line it writes, to its standard output or error, to `output` as it comes, and
    /// returns its exit status. Cancelling the task ends the program.
    ///
    /// - Parameter output: Called on another thread with each line that isn't empty, without its end, its colours or
    /// the steps of its progress bars.
    /// - Returns: The exit status.
    /// - Throws: ``CommandError`` if the program can't start.
    func run(output: @escaping @Sendable (String) -> Void) async throws(CommandError) -> Int32 {
        let process = Process()
        process.executableURL = program
        process.arguments = arguments
        if let directory {
            process.currentDirectoryURL = directory
        }
        process.environment = environment.variables
        let pipe = Pipe()
        process.standardOutput = pipe
        process.standardError = pipe
        process.standardInput = FileHandle.nullDevice
        let running = RunningProcess(process)
        do {
            try process.run()
        }
        catch {
            throw CommandError(
                description: "\(program.lastPathComponent) couldn't start: \(error.localizedDescription)"
            )
        }
        return await withTaskCancellationHandler {
            await withCheckedContinuation { continuation in
                // Reading blocks, so it happens on a thread of its own, until the program closes its output.
                Thread.detachNewThread {
                    let reader = LineReader(output)
                    let handle = pipe.fileHandleForReading
                    while true {
                        let data = handle.availableData
                        if data.isEmpty {
                            break
                        }
                        reader.append(data)
                    }
                    reader.finish()
                    continuation.resume(returning: running.waitForStatus())
                }
            }
        } onCancel: {
            running.terminate()
        }
    }

    /// Runs the program and returns its status and everything it wrote, for short programs such as `--version`.
    ///
    /// - Parameter timeout: How long it may take; it's ended after that.
    /// - Throws: ``CommandError`` if it can't start or takes too long.
    func capture(timeout: Duration = .seconds(15)) async throws(CommandError) -> (status: Int32, output: String) {
        let collected = Collected()
        let result: Result<Int32, CommandError> = await withTaskGroup(of: Result<Int32, CommandError>?.self) { group in
            group.addTask {
                do throws(CommandError) {
                    return try await .success(run { collected.append($0) })
                }
                catch {
                    return .failure(error)
                }
            }
            group.addTask {
                try? await Task.sleep(for: timeout)
                return Task.isCancelled ? nil : .failure(CommandError(description: "\(commandLine) took too long"))
            }
            let first = await group.next() ?? nil
            group.cancelAll()
            return first ?? .failure(CommandError(description: "\(commandLine) was cancelled"))
        }
        return try (result.get(), collected.text)
    }
}

/// A process that another thread waits for, and that cancellation can end.
private final class RunningProcess: @unchecked Sendable {
    private let process: Process
    private let lock = NSLock()

    init(_ process: Process) {
        self.process = process
    }

    /// Ends the process, if it's still running: on macOS and Linux, it's asked to end, and killed if it's still there
    /// two seconds later, as an interactive shell ignores the request.
    func terminate() {
        lock.withLock {
            guard process.isRunning else {
                return
            }
            process.terminate()
            #if !os(Windows)
                let identifier = process.processIdentifier
                DispatchQueue.global().asyncAfter(deadline: .now() + 2) { [self] in
                    if process.isRunning {
                        kill(identifier, SIGKILL)
                    }
                }
            #endif
        }
    }

    /// Waits for the process to end, and returns its exit status.
    func waitForStatus() -> Int32 {
        process.waitUntilExit()
        return process.terminationStatus
    }
}

/// The lines that a program wrote, collected from another thread.
private final class Collected: @unchecked Sendable {
    private var lines: [String] = []
    private let lock = NSLock()

    /// Adds a line.
    func append(_ line: String) {
        lock.withLock { lines.append(line) }
    }

    /// The lines, joined with line ends.
    var text: String {
        lock.withLock { lines.joined(separator: "\n") }
    }
}

/// Cuts what a program writes into lines, without their colours and the steps of their progress bars.
final class LineReader: @unchecked Sendable {
    private var buffer = Data()
    private let output: @Sendable (String) -> Void

    init(_ output: @escaping @Sendable (String) -> Void) {
        self.output = output
    }

    /// Adds bytes, and sends each line they complete. A carriage return ends a line too, as progress bars use it.
    func append(_ data: Data) {
        buffer.append(data)
        while let end = buffer.firstIndex(where: { $0 == 0x0A || $0 == 0x0D }) {
            send(buffer[buffer.startIndex ..< end])
            buffer.removeSubrange(buffer.startIndex ... end)
        }
    }

    /// Sends what is left, a line without an end.
    func finish() {
        send(buffer)
        buffer.removeAll()
    }

    /// Sends a line, cleaned, unless nothing is left of it.
    private func send(_ bytes: Data) {
        let line = Self.clean(String(decoding: bytes, as: UTF8.self))
        if !line.trimmingCharacters(in: .whitespaces).isEmpty {
            output(line)
        }
    }

    /// A line without the escape sequences of terminals, such as colours, and without other control characters.
    static func clean(_ line: String) -> String {
        var result = String.UnicodeScalarView()
        var scalars = line.unicodeScalars.makeIterator()
        while let scalar = scalars.next() {
            if scalar == "\u{1B}" {
                // CSI (ESC [ … final byte) or OSC (ESC ] … BEL or ESC \); any other escape takes one more character.
                switch scalars.next() {
                case "[":
                    while let next = scalars.next(), !(0x40 ... 0x7E).contains(next.value) {
                    }
                case "]":
                    var previous: Unicode.Scalar?
                    while let next = scalars.next(), next != "\u{07}", !(previous == "\u{1B}" && next == "\\") {
                        previous = next
                    }
                default:
                    break
                }
            }
            else if scalar == "\t" {
                result.append(contentsOf: "    ".unicodeScalars)
            }
            else if scalar.value >= 0x20, scalar.value != 0x7F {
                result.append(scalar)
            }
        }
        return .init(result)
    }
}
