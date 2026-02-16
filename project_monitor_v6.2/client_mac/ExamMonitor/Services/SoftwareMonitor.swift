import Foundation

/// Monitors installed software on macOS and checks against flagged list.
class SoftwareMonitor {
    private var flaggedSoftware: [String]
    
    init(flaggedSoftware: [String] = []) {
        self.flaggedSoftware = flaggedSoftware.map { $0.lowercased() }
    }
    
    func updateFlaggedList(_ software: [String]) {
        self.flaggedSoftware = software.map { $0.lowercased() }
    }
    
    /// Get all installed software from macOS with flagged status.
    func getInstalledSoftware() -> [SoftwareInfo] {
        var softwareList: [SoftwareInfo] = []
        var seenNames = Set<String>()
        
        // Scan /Applications directories (fast - filesystem only, no subprocess)
        let appDirs = [
            "/Applications",
            NSHomeDirectory() + "/Applications"
        ]
        
        for dir in appDirs {
            let apps = scanApplicationsDirectory(dir)
            for app in apps {
                let key = app.name.lowercased()
                guard !seenNames.contains(key) else { continue }
                seenNames.insert(key)
                softwareList.append(app)
            }
        }
        
        // Also scan Homebrew Caskroom for CLI-installed apps
        let caskDirs = [
            "/opt/homebrew/Caskroom",
            "/usr/local/Caskroom"
        ]
        for dir in caskDirs {
            let apps = scanCaskroom(dir)
            for app in apps {
                let key = app.name.lowercased()
                guard !seenNames.contains(key) else { continue }
                seenNames.insert(key)
                softwareList.append(app)
            }
        }
        
        // Sort by name
        softwareList.sort { $0.name.lowercased() < $1.name.lowercased() }
        
        return softwareList
    }
    
    /// Scan an Applications directory for .app bundles.
    private func scanApplicationsDirectory(_ path: String) -> [SoftwareInfo] {
        var apps: [SoftwareInfo] = []
        let fm = FileManager.default
        
        guard let contents = try? fm.contentsOfDirectory(atPath: path) else {
            return apps
        }
        
        for item in contents {
            guard item.hasSuffix(".app") else { continue }
            
            let appPath = (path as NSString).appendingPathComponent(item)
            let plistPath = (appPath as NSString).appendingPathComponent("Contents/Info.plist")
            
            let name = (item as NSString).deletingPathExtension
            var version = ""
            var publisher = ""
            
            // Read Info.plist for version and publisher
            if let plistData = fm.contents(atPath: plistPath),
               let plist = try? PropertyListSerialization.propertyList(from: plistData, format: nil) as? [String: Any] {
                version = plist["CFBundleShortVersionString"] as? String ?? plist["CFBundleVersion"] as? String ?? ""
                publisher = plist["CFBundleIdentifier"] as? String ?? ""
            }
            
            // Get install/modification date
            var installDate = ""
            if let attrs = try? fm.attributesOfItem(atPath: appPath),
               let modDate = attrs[.modificationDate] as? Date {
                let formatter = DateFormatter()
                formatter.dateFormat = "yyyyMMdd"
                installDate = formatter.string(from: modDate)
            }
            
            apps.append(SoftwareInfo(
                name: name,
                version: version,
                publisher: publisher,
                installDate: installDate,
                flagged: isFlagged(name: name, publisher: publisher)
            ))
        }
        
        return apps
    }
    
    /// Scan Homebrew Caskroom for additionally installed apps.
    private func scanCaskroom(_ path: String) -> [SoftwareInfo] {
        var apps: [SoftwareInfo] = []
        let fm = FileManager.default
        
        guard let casks = try? fm.contentsOfDirectory(atPath: path) else { return apps }
        
        for cask in casks {
            guard !cask.hasPrefix(".") else { continue }
            let caskPath = (path as NSString).appendingPathComponent(cask)
            
            // Get latest version directory
            guard let versions = try? fm.contentsOfDirectory(atPath: caskPath) else { continue }
            let version = versions.sorted().last ?? ""
            
            apps.append(SoftwareInfo(
                name: cask,
                version: version,
                publisher: "homebrew-cask",
                installDate: "",
                flagged: isFlagged(name: cask, publisher: "homebrew-cask")
            ))
        }
        
        return apps
    }
    
    /// Check if software is flagged.
    func isFlagged(name: String, publisher: String) -> Bool {
        let nameLower = name.lowercased()
        let publisherLower = publisher.lowercased()
        
        for flagged in flaggedSoftware {
            let flaggedLower = flagged.lowercased()
            
            if nameLower.contains(flaggedLower) || publisherLower.contains(flaggedLower) {
                return true
            }
        }
        
        return false
    }
    
    /// Get only flagged installed software.
    func getFlaggedSoftware() -> [SoftwareInfo] {
        return getInstalledSoftware().filter { $0.flagged }
    }
    
    /// Get count of flagged software.
    func getFlaggedCount() -> Int {
        return getFlaggedSoftware().count
    }
}
