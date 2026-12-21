import Foundation
#if os(Windows)
    import WinSDK
#elseif canImport(Glibc)
    import Glibc
#elseif canImport(Musl)
    import Musl
#endif

#if os(Windows)

    /// A program that is running, started without the console window that Windows gives a console program when its
    /// parent has no console, as the assistant hasn't. Foundation's `Process` can't ask for that, so it starts the
    /// program with `CreateProcessW` and `CREATE_NO_WINDOW`; the programs that the program starts get no window either.
    ///
    /// What the program writes, to its standard output or error, comes together through ``readChunk()``.
    final class LaunchedProcess: @unchecked Sendable {
        private let process: HANDLE?
        private let output: HANDLE?
        private let lock = NSLock()
        private var finished = false

        /// Starts the program.
        ///
        /// - Throws: ``CommandError`` if it can't start.
        init(_ command: Command) throws(CommandError) {
            var security = SECURITY_ATTRIBUTES(
                nLength: DWORD(MemoryLayout<SECURITY_ATTRIBUTES>.size),
                lpSecurityDescriptor: nil,
                bInheritHandle: true
            )
            var reading: HANDLE?
            var writing: HANDLE?
            guard CreatePipe(&reading, &writing, &security, 0) else {
                throw Self.failure(command)
            }
            // Only the program's end of the pipe is inherited.
            SetHandleInformation(reading, DWORD(HANDLE_FLAG_INHERIT), 0)
            let input = "NUL".withCString(encodedAs: UTF16.self) {
                CreateFileW(
                    $0,
                    DWORD(GENERIC_READ),
                    DWORD(FILE_SHARE_READ | FILE_SHARE_WRITE),
                    &security,
                    DWORD(OPEN_EXISTING),
                    DWORD(FILE_ATTRIBUTE_NORMAL),
                    nil
                )
            }

            var startup = STARTUPINFOW()
            startup.cb = DWORD(MemoryLayout<STARTUPINFOW>.size)
            startup.dwFlags = DWORD(STARTF_USESTDHANDLES)
            startup.hStdInput = input
            startup.hStdOutput = writing
            startup.hStdError = writing
            var information = PROCESS_INFORMATION()
            var line = Array(Self.commandLine(command).utf16) + [0]
            var environment = Self.environmentBlock(command.environment.variables)
            let directory = command.directory.map {
                Array($0.path.replacingOccurrences(of: "/", with: "\\").utf16) + [0]
            }
            let flags = DWORD(CREATE_UNICODE_ENVIRONMENT | CREATE_NO_WINDOW)
            func create(_ directory: UnsafePointer<WCHAR>?) -> Bool {
                // No program name: Windows finds it in the command line, and runs a `.cmd` such as `npm.cmd` with
                // the command interpreter.
                CreateProcessW(nil, &line, nil, nil, true, flags, &environment, directory, &startup, &information)
            }
            let created = directory.map { $0.withUnsafeBufferPointer { create($0.baseAddress) } } ?? create(nil)
            let failure = created ? nil : Self.failure(command)

            // The program has its own copies of these now.
            CloseHandle(writing)
            CloseHandle(input)
            if let failure {
                CloseHandle(reading)
                throw failure
            }
            CloseHandle(information.hThread)
            process = information.hProcess
            output = reading
        }

        /// What the program has written since the last call, or no bytes when it has closed its output.
        func readChunk() -> Data {
            var buffer = [UInt8](repeating: 0, count: 4096)
            var count: DWORD = 0
            guard ReadFile(output, &buffer, DWORD(buffer.count), &count, nil), count > 0 else {
                return Data()
            }
            return Data(buffer[..<Int(count)])
        }

        /// Ends the program, if it's still running.
        func terminate() {
            lock.withLock {
                if !finished {
                    TerminateProcess(process, 1)
                }
            }
        }

        /// Waits for the program to end, and returns its exit status.
        func waitForStatus() -> Int32 {
            WaitForSingleObject(process, INFINITE)
            var status: DWORD = 0
            GetExitCodeProcess(process, &status)
            lock.withLock {
                finished = true
                CloseHandle(process)
                CloseHandle(output)
            }
            return Int32(bitPattern: status)
        }

        /// The command line that Windows gives the program: its file and its arguments, each quoted as the programs
        /// that read it, with `CommandLineToArgvW` or the C runtime, expect.
        static func commandLine(_ command: Command) -> String {
            let file = command.program.path.replacingOccurrences(of: "/", with: "\\")
            return ([file] + command.arguments).map(quoted).joined(separator: " ")
        }

        /// An argument, between quotes if it needs them, with the backslashes before a quote doubled.
        static func quoted(_ argument: String) -> String {
            if !argument.isEmpty, !argument.contains(where: { " \t\n\u{0B}\"".contains($0) }) {
                return argument
            }
            var result = "\""
            var backslashes = 0
            for character in argument {
                switch character {
                case "\\":
                    backslashes += 1
                case "\"":
                    result += String(repeating: "\\", count: backslashes * 2 + 1) + "\""
                    backslashes = 0
                default:
                    result += String(repeating: "\\", count: backslashes) + String(character)
                    backslashes = 0
                }
            }
            return result + String(repeating: "\\", count: backslashes * 2) + "\""
        }

        /// The variables as `CreateProcessW` takes them: `NAME=value` each ended by a zero, sorted by name, and a last
        /// zero.
        private static func environmentBlock(_ variables: [String: String]) -> [WCHAR] {
            var block: [WCHAR] = []
            for (name, value) in variables.sorted(by: { $0.key.uppercased() < $1.key.uppercased() }) {
                block += Array("\(name)=\(value)".utf16) + [0]
            }
            return block + (block.isEmpty ? [0, 0] : [0])
        }

        /// The error of the last call of Windows, as the reason that a program couldn't start.
        private static func failure(_ command: Command) -> CommandError {
            let code = GetLastError()
            var message = [WCHAR](repeating: 0, count: 512)
            let length = FormatMessageW(
                DWORD(FORMAT_MESSAGE_FROM_SYSTEM | FORMAT_MESSAGE_IGNORE_INSERTS),
                nil,
                code,
                0,
                &message,
                DWORD(message.count),
                nil
            )
            let reason = length > 0
                ? String(decoding: message[..<Int(length)], as: UTF16.self).trimmingCharacters(in: .whitespacesAndNewlines)
                : "error \(code)"
            return CommandError(description: "\(command.program.lastPathComponent) couldn't start: \(reason)")
        }
    }

#else

    /// A program that is running; what it writes, to its standard output or error, comes together through
    /// ``readChunk()``.
    final class LaunchedProcess: @unchecked Sendable {
        private let process = Process()
        private let pipe = Pipe()
        private let lock = NSLock()

        /// Starts the program.
        ///
        /// - Throws: ``CommandError`` if it can't start.
        init(_ command: Command) throws(CommandError) {
            process.executableURL = command.program
            process.arguments = command.arguments
            if let directory = command.directory {
                process.currentDirectoryURL = directory
            }
            process.environment = command.environment.variables
            process.standardOutput = pipe
            process.standardError = pipe
            process.standardInput = FileHandle.nullDevice
            do {
                try process.run()
            }
            catch {
                throw CommandError(
                    description: "\(command.program.lastPathComponent) couldn't start: \(error.localizedDescription)"
                )
            }
        }

        /// What the program has written since the last call, or no bytes when it has closed its output.
        func readChunk() -> Data {
            pipe.fileHandleForReading.availableData
        }

        /// Ends the program, if it's still running: it's asked to end, and killed if it's still there two seconds
        /// later, as an interactive shell ignores the request.
        func terminate() {
            lock.withLock {
                guard process.isRunning else {
                    return
                }
                process.terminate()
                let identifier = process.processIdentifier
                DispatchQueue.global().asyncAfter(deadline: .now() + 2) { [self] in
                    if process.isRunning {
                        kill(identifier, SIGKILL)
                    }
                }
            }
        }

        /// Waits for the program to end, and returns its exit status.
        func waitForStatus() -> Int32 {
            process.waitUntilExit()
            return process.terminationStatus
        }
    }

#endif
