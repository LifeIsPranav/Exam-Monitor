import Foundation

/// Manages local configuration and flaglists persistence.
class ConfigManager {
    static let shared = ConfigManager()
    
    private var configPath: URL
    private(set) var settings: AppSettings
    private(set) var buildInfo: BuildInfo
    
    private init() {
        // Determine config directory
        let appSupport = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first!
        let configDir = appSupport.appendingPathComponent("ExamMonitor", isDirectory: true)
        
        // Ensure directory exists
        try? FileManager.default.createDirectory(at: configDir, withIntermediateDirectories: true)
        
        self.configPath = configDir.appendingPathComponent("settings.json")
        self.settings = AppSettings.default
        self.buildInfo = BuildInfo(buildHash: "DEVELOPMENT", version: "1.0.0", buildDate: "")
        
        loadSettings()
        loadBuildInfo()
    }
    
    // MARK: - Settings Management
    
    private func loadSettings() {
        // First try loading from the config path in Application Support
        if FileManager.default.fileExists(atPath: configPath.path) {
            do {
                let data = try Data(contentsOf: configPath)
                settings = try JSONDecoder().decode(AppSettings.self, from: data)
                return
            } catch {
                print("[ConfigManager] Error loading saved settings: \(error)")
            }
        }
        
        // Fall back to bundled settings
        if let bundledPath = Bundle.main.url(forResource: "settings", withExtension: "json") {
            do {
                let data = try Data(contentsOf: bundledPath)
                settings = try JSONDecoder().decode(AppSettings.self, from: data)
                saveSettings() // Copy to Application Support
                return
            } catch {
                print("[ConfigManager] Error loading bundled settings: \(error)")
            }
        }
        
        // Try relative path (for development)
        let devConfigPath = URL(fileURLWithPath: #file)
            .deletingLastPathComponent()
            .deletingLastPathComponent()
            .appendingPathComponent("config")
            .appendingPathComponent("settings.json")
        
        if FileManager.default.fileExists(atPath: devConfigPath.path) {
            do {
                let data = try Data(contentsOf: devConfigPath)
                settings = try JSONDecoder().decode(AppSettings.self, from: data)
                saveSettings()
                return
            } catch {
                print("[ConfigManager] Error loading dev settings: \(error)")
            }
        }
        
        print("[ConfigManager] Using default settings")
    }
    
    func saveSettings() {
        do {
            let encoder = JSONEncoder()
            encoder.outputFormatting = [.prettyPrinted, .sortedKeys]
            let data = try encoder.encode(settings)
            try data.write(to: configPath, options: .atomic)
        } catch {
            print("[ConfigManager] Error saving settings: \(error)")
        }
    }
    
    // MARK: - Build Info
    
    private func loadBuildInfo() {
        // Try bundled
        if let bundledPath = Bundle.main.url(forResource: "build_info", withExtension: "json") {
            do {
                let data = try Data(contentsOf: bundledPath)
                buildInfo = try JSONDecoder().decode(BuildInfo.self, from: data)
                return
            } catch {
                print("[ConfigManager] Error loading bundled build_info: \(error)")
            }
        }
        
        // Try relative path (for development)
        let devPath = URL(fileURLWithPath: #file)
            .deletingLastPathComponent()
            .deletingLastPathComponent()
            .appendingPathComponent("config")
            .appendingPathComponent("build_info.json")
        
        if FileManager.default.fileExists(atPath: devPath.path) {
            do {
                let data = try Data(contentsOf: devPath)
                buildInfo = try JSONDecoder().decode(BuildInfo.self, from: data)
                return
            } catch {
                print("[ConfigManager] Error loading dev build_info: \(error)")
            }
        }
    }
    
    // MARK: - Accessors
    
    var serverUrl: String {
        get { settings.serverUrl }
        set {
            settings.serverUrl = newValue
            saveSettings()
        }
    }
    
    var localVersion: Int {
        get { settings.localVersion }
        set {
            settings.localVersion = newValue
            saveSettings()
        }
    }
    
    var flaggedPrograms: [String] {
        get { settings.flaggedPrograms }
        set {
            settings.flaggedPrograms = newValue
            saveSettings()
        }
    }
    
    var flaggedSoftware: [String] {
        get { settings.flaggedSoftware }
        set {
            settings.flaggedSoftware = newValue
            saveSettings()
        }
    }
    
    var buildHash: String {
        buildInfo.buildHash
    }
    
    func updateFromServer(programs: [String], software: [String], version: Int) {
        settings.flaggedPrograms = programs
        settings.flaggedSoftware = software
        settings.localVersion = version
        saveSettings()
    }
}
