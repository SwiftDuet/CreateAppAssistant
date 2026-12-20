import SwiftDuet

/// Opens the assistant's window, which is the whole application: it ends when the window closes.
@MainActor
final class AppDelegate: DesktopDelegate {
    let window = AssistantWindow()

    func didFinishLaunching() {
        Desktop.shared.attach(window)
    }
}

@main
struct CreateAppAssistant {
    @MainActor
    static func main() {
        #if os(Linux)
        Desktop.Linux.disableTransparentHugePages()
        #endif
        Desktop.shared.delegate = AppDelegate()
        Desktop.shared.run()
    }
}
