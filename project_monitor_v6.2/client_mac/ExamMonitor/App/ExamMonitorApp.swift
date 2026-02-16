import SwiftUI
import AppKit

// MARK: - App Delegate (menu bar icon + close-to-tray)

class AppDelegate: NSObject, NSApplicationDelegate, NSWindowDelegate {
    
    var statusItem: NSStatusItem!
    var statusMenu: NSMenu!
    private var windowSetupDone = false
    
    func applicationDidFinishLaunching(_ notification: Notification) {
        NSApp.setActivationPolicy(.regular)
        setupMenuBarIcon()
        setAppIcon()
        
        // Hook into the main window to intercept close
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) {
            self.setupWindowDelegate()
        }
    }
    
    // MARK: App Icon (Dock)
    
    private func setAppIcon() {
        // Use the bundled icon.png as the Dock icon
        if let iconPath = Bundle.main.path(forResource: "icon", ofType: "png"),
           let image = NSImage(contentsOfFile: iconPath) {
            NSApp.applicationIconImage = image
        }
    }
    
    // MARK: Menu Bar Icon Setup
    
    private func setupMenuBarIcon() {
        statusItem = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
        
        // Load the icon from the app bundle Resources
        if let button = statusItem.button {
            if let iconPath = Bundle.main.path(forResource: "menubar_icon", ofType: "png"),
               let image = NSImage(contentsOfFile: iconPath) {
                image.size = NSSize(width: 18, height: 18)
                // Don't set as template so we keep the original colors from the Windows icon
                image.isTemplate = false
                button.image = image
            } else {
                // Fallback: use SF Symbol
                button.image = NSImage(systemSymbolName: "shield.checkered", accessibilityDescription: "Exam Monitor")
            }
            button.toolTip = "Exam Monitor - Running"
        }
        
        // Build the menu
        statusMenu = NSMenu()
        
        let titleItem = NSMenuItem(title: "Exam Monitor", action: nil, keyEquivalent: "")
        titleItem.isEnabled = false
        let attrs: [NSAttributedString.Key: Any] = [
            .font: NSFont.boldSystemFont(ofSize: 13)
        ]
        titleItem.attributedTitle = NSAttributedString(string: "Exam Monitor — Running", attributes: attrs)
        statusMenu.addItem(titleItem)
        
        statusMenu.addItem(NSMenuItem.separator())
        
        let openItem = NSMenuItem(title: "Open Exam Monitor", action: #selector(openFromMenuBar), keyEquivalent: "o")
        openItem.target = self
        statusMenu.addItem(openItem)
        
        statusMenu.addItem(NSMenuItem.separator())
        
        let quitItem = NSMenuItem(title: "Quit", action: #selector(quitFromMenuBar), keyEquivalent: "q")
        quitItem.target = self
        statusMenu.addItem(quitItem)
        
        statusItem.menu = statusMenu
    }
    
    // MARK: Window Delegate Setup
    
    private func setupWindowDelegate() {
        for window in NSApp.windows {
            if window.isVisible && !window.className.contains("NSStatusBar") {
                window.delegate = self
                windowSetupDone = true
                return
            }
        }
        // If window wasn't found yet, try again shortly
        if !windowSetupDone {
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) {
                self.setupWindowDelegate()
            }
        }
    }
    
    // MARK: Window Close → Hide
    
    func windowShouldClose(_ sender: NSWindow) -> Bool {
        // Hide the window instead of closing it → minimize to menu bar
        sender.orderOut(nil)
        // Hide dock icon when window is hidden (app lives in menu bar only)
        NSApp.setActivationPolicy(.accessory)
        return false
    }
    
    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
        return false
    }
    
    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        showWindow()
        return true
    }
    
    // MARK: Menu Bar Actions
    
    @objc func openFromMenuBar() {
        showWindow()
    }
    
    @objc func quitFromMenuBar() {
        NSApplication.shared.terminate(nil)
    }
    
    func showWindow() {
        NSApp.setActivationPolicy(.regular)
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.1) {
            for window in NSApp.windows {
                if !window.className.contains("NSStatusBar") {
                    window.makeKeyAndOrderFront(nil)
                    break
                }
            }
            NSApp.activate(ignoringOtherApps: true)
            // Re-attach delegate in case SwiftUI recreated the window
            self.setupWindowDelegate()
        }
    }
    
    // MARK: Update status menu dynamically
    
    func updateStatus(isLoggedIn: Bool, userName: String, isOnline: Bool) {
        guard let titleItem = statusMenu?.items.first else { return }
        let status: String
        if isLoggedIn {
            let conn = isOnline ? "Connected" : "Offline"
            status = "Exam Monitor — \(userName) (\(conn))"
        } else {
            status = "Exam Monitor — Not logged in"
        }
        let attrs: [NSAttributedString.Key: Any] = [
            .font: NSFont.boldSystemFont(ofSize: 13)
        ]
        titleItem.attributedTitle = NSAttributedString(string: status, attributes: attrs)
    }
}

/// Main entry point for the Exam Monitor macOS application.
@main
struct ExamMonitorApp: App {
    @NSApplicationDelegateAdaptor(AppDelegate.self) var appDelegate
    @StateObject private var appState = AppState()
    
    init() {
        print("[ExamMonitor] Starting application...")
        print("[ExamMonitor] Checking system environment...")
    }
    
    var body: some Scene {
        // Main Window
        WindowGroup {
            ContentView()
                .environmentObject(appState)
                .frame(minWidth: 800, minHeight: 600)
                .task {
                    await appState.checkForVMAsync()
                }
                .onChange(of: appState.isLoggedIn) { _ in
                    appDelegate.updateStatus(
                        isLoggedIn: appState.isLoggedIn,
                        userName: appState.userName,
                        isOnline: appState.isOnline
                    )
                }
                .onChange(of: appState.isOnline) { _ in
                    appDelegate.updateStatus(
                        isLoggedIn: appState.isLoggedIn,
                        userName: appState.userName,
                        isOnline: appState.isOnline
                    )
                }
        }
        .windowStyle(.titleBar)
        .defaultSize(width: 900, height: 700)
        .commands {
            CommandGroup(after: .newItem) {
                Button("Refresh Scan") {
                    Task { await appState.refreshData() }
                }
                .keyboardShortcut("r", modifiers: .command)
                .disabled(!appState.isLoggedIn || appState.isScanning)
                
                Button("Send Data") {
                    Task { await appState.sendData() }
                }
                .keyboardShortcut("s", modifiers: .command)
                .disabled(!appState.isLoggedIn || appState.isSending)
            }
        }
    }
}
