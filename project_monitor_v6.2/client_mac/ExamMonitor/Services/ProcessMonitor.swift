import Foundation
import AppKit

/// Monitors running processes and detects flagged ones on macOS.
class ProcessMonitor {
    private var flaggedPrograms: [String]
    
    init(flaggedPrograms: [String] = []) {
        self.flaggedPrograms = flaggedPrograms.map { $0.lowercased() }
    }
    
    func updateFlaggedList(_ programs: [String]) {
        self.flaggedPrograms = programs.map { $0.lowercased() }
    }
    
    /// Get all running processes with flagged status.
    func getAllProcesses() -> [ProcessItem] {
        var processes: [ProcessItem] = []
        var seenPIDs = Set<Int32>()
        
        // Method 1: Get GUI applications via NSWorkspace
        let runningApps = NSWorkspace.shared.runningApplications
        for app in runningApps {
            let pid = app.processIdentifier
            guard !seenPIDs.contains(pid) else { continue }
            seenPIDs.insert(pid)
            
            let name = app.localizedName ?? app.bundleIdentifier ?? "Unknown"
            let exe = app.executableURL?.path ?? app.bundleURL?.path ?? ""
            let status = app.isTerminated ? "terminated" : (app.isActive ? "active" : "running")
            
            let proc = ProcessItem(
                pid: pid,
                name: name,
                status: status,
                exe: exe,
                flagged: isFlagged(name: name, exe: exe)
            )
            processes.append(proc)
        }
        
        // Method 2: Get all processes via ps command for comprehensive coverage
        let psProcesses = getProcessesViaPSCommand()
        for proc in psProcesses {
            guard !seenPIDs.contains(proc.pid) else { continue }
            seenPIDs.insert(proc.pid)
            processes.append(proc)
        }
        
        return processes
    }
    
    /// Get processes using the ps command for comprehensive coverage.
    private func getProcessesViaPSCommand() -> [ProcessItem] {
        var processes: [ProcessItem] = []
        
        let process = Process()
        process.executableURL = URL(fileURLWithPath: "/bin/ps")
        process.arguments = ["-axo", "pid,stat,comm"]
        
        let pipe = Pipe()
        process.standardOutput = pipe
        process.standardError = Pipe()
        
        do {
            try process.run()
            process.waitUntilExit()
            
            let data = pipe.fileHandleForReading.readDataToEndOfFile()
            let output = String(data: data, encoding: .utf8) ?? ""
            
            let lines = output.components(separatedBy: "\n")
            for line in lines.dropFirst() { // Skip header
                let trimmed = line.trimmingCharacters(in: .whitespaces)
                guard !trimmed.isEmpty else { continue }
                
                let components = trimmed.split(separator: " ", maxSplits: 2).map(String.init)
                guard components.count >= 3 else { continue }
                
                guard let pid = Int32(components[0]) else { continue }
                let status = components[1]
                let command = components[2]
                
                // Extract just the process name from full path
                let name = (command as NSString).lastPathComponent
                
                let proc = ProcessItem(
                    pid: pid,
                    name: name,
                    status: status.contains("R") ? "running" : (status.contains("S") ? "sleeping" : status),
                    exe: command,
                    flagged: isFlagged(name: name, exe: command)
                )
                processes.append(proc)
            }
        } catch {
            print("[ProcessMonitor] Error running ps: \(error)")
        }
        
        return processes
    }
    
    /// Check if a process is flagged.
    func isFlagged(name: String, exe: String) -> Bool {
        let nameLower = name.lowercased()
        let exeLower = exe.lowercased()
        
        for flagged in flaggedPrograms {
            let flaggedLower = flagged.lowercased()
            
            // Remove .exe suffix for cross-platform matching
            let flaggedClean = flaggedLower.hasSuffix(".exe")
                ? String(flaggedLower.dropLast(4))
                : flaggedLower
            
            // Check exact name match (with or without .exe)
            if flaggedLower == nameLower || flaggedClean == nameLower {
                return true
            }
            
            // Check if flagged keyword is contained in process name or exe path
            if nameLower.contains(flaggedClean) || exeLower.contains(flaggedClean) {
                return true
            }
            
            // Check macOS .app bundle name
            if exeLower.contains("\(flaggedClean).app") {
                return true
            }
        }
        
        return false
    }
    
    /// Get only flagged processes.
    func getFlaggedProcesses() -> [ProcessItem] {
        return getAllProcesses().filter { $0.flagged }
    }
    
    /// Get count of flagged processes.
    func getFlaggedCount() -> Int {
        return getFlaggedProcesses().count
    }
}
