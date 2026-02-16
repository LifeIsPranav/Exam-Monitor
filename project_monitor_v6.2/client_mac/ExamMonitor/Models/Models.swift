import Foundation

// MARK: - Process Info
struct ProcessItem: Identifiable, Codable {
    var id: Int32 { pid }
    let pid: Int32
    let name: String
    let status: String
    let exe: String
    var flagged: Bool
    
    enum CodingKeys: String, CodingKey {
        case pid, name, status, exe, flagged
    }
}

// MARK: - Software Info
struct SoftwareInfo: Identifiable, Codable {
    let id: String
    let name: String
    let version: String
    let publisher: String
    let installDate: String
    var flagged: Bool
    
    enum CodingKeys: String, CodingKey {
        case name, version, publisher, flagged
        case installDate = "install_date"
    }
    
    init(name: String, version: String = "", publisher: String = "", installDate: String = "", flagged: Bool = false) {
        self.id = UUID().uuidString
        self.name = name
        self.version = version
        self.publisher = publisher
        self.installDate = installDate
        self.flagged = flagged
    }
    
    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        self.name = try container.decode(String.self, forKey: .name)
        self.version = try container.decodeIfPresent(String.self, forKey: .version) ?? ""
        self.publisher = try container.decodeIfPresent(String.self, forKey: .publisher) ?? ""
        self.installDate = try container.decodeIfPresent(String.self, forKey: .installDate) ?? ""
        self.flagged = try container.decodeIfPresent(Bool.self, forKey: .flagged) ?? false
        self.id = UUID().uuidString
    }
    
    func encode(to encoder: Encoder) throws {
        var container = encoder.container(keyedBy: CodingKeys.self)
        try container.encode(name, forKey: .name)
        try container.encode(version, forKey: .version)
        try container.encode(publisher, forKey: .publisher)
        try container.encode(installDate, forKey: .installDate)
        try container.encode(flagged, forKey: .flagged)
    }
}

// MARK: - Network Details
struct NetworkDetails: Codable {
    var ssid: String?
    var bssid: String?
    var signalDbm: Int?
    var interface_: String?
    var band: String?
    var localIp: String?
    var defaultGatewayIp: String?
    var deviceFingerprint: String?
    var macAddress: String?
    var channel: Int?
    var frequency: Int?
    
    enum CodingKeys: String, CodingKey {
        case ssid, bssid, band, channel, frequency
        case signalDbm = "signal_dbm"
        case interface_ = "interface"
        case localIp
        case defaultGatewayIp = "default_gateway_ip"
        case deviceFingerprint = "device_fingerprint"
        case macAddress = "mac_address"
    }
}

// MARK: - Auto Report Settings
struct AutoReportSettings: Codable {
    let enabled: Bool
    let intervalMinutes: Int
    let frequency: Int
}

// MARK: - Server Responses
struct PingResponse: Codable {
    let status: String
    let timestamp: String
}

struct FlaglistResponse: Codable {
    let needsUpdate: Bool
    let version: Int
    let programs: [String]
    let software: [String]
    let lastUpdated: Int64?
    let autoReport: AutoReportSettings?
}

struct SubmitResponse: Codable {
    let success: Bool?
    let message: String?
    let error: String?
    let submissionId: String?
}

// MARK: - Submit Payload
struct SubmitPayload: Codable {
    let name: String
    let rollNumber: String
    let email: String
    let ipAddress: String
    let buildHash: String
    let platform: String
    let processes: [ProcessItem]
    let software: [SoftwareInfo]
    let networkDetails: NetworkDetails
}

// MARK: - Settings
struct AppSettings: Codable {
    var serverUrl: String
    var localVersion: Int
    var flaggedPrograms: [String]
    var flaggedSoftware: [String]
    
    enum CodingKeys: String, CodingKey {
        case serverUrl = "server_url"
        case localVersion = "local_version"
        case flaggedPrograms = "flagged_programs"
        case flaggedSoftware = "flagged_software"
    }
    
    static var `default`: AppSettings {
        AppSettings(
            serverUrl: "http://localhost:5000",
            localVersion: 0,
            flaggedPrograms: ["anydesk", "teamviewer", "rustdesk", "ultraviewer"],
            flaggedSoftware: ["anydesk", "teamviewer", "rustdesk", "ultraviewer"]
        )
    }
}

// MARK: - Build Info
struct BuildInfo: Codable {
    let buildHash: String
    let version: String
    let buildDate: String
    
    enum CodingKeys: String, CodingKey {
        case buildHash = "build_hash"
        case version
        case buildDate = "build_date"
    }
}
