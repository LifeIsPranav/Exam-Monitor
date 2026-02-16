import Foundation
import CommonCrypto
import SystemConfiguration

/// Handles all communication with the backend server.
class ServerClient {
    private let baseURL: String
    private let timeout: TimeInterval = 10
    private let session: URLSession
    private let buildHash: String
    
    var isOnline: Bool = false
    var lastError: String?
    
    init(baseURL: String) {
        self.baseURL = baseURL.hasSuffix("/") ? String(baseURL.dropLast()) : baseURL
        self.buildHash = ConfigManager.shared.buildHash
        
        let config = URLSessionConfiguration.default
        config.timeoutIntervalForRequest = 10
        config.timeoutIntervalForResource = 30
        self.session = URLSession(configuration: config)
    }
    
    // MARK: - Network Info Helpers
    
    func getLocalIP() -> String {
        var address = "127.0.0.1"
        var ifaddr: UnsafeMutablePointer<ifaddrs>?
        
        guard getifaddrs(&ifaddr) == 0, let firstAddr = ifaddr else {
            return address
        }
        defer { freeifaddrs(ifaddr) }
        
        var ptr = firstAddr
        while true {
            let interface = ptr.pointee
            let addrFamily = interface.ifa_addr.pointee.sa_family
            
            if addrFamily == UInt8(AF_INET) {
                let name = String(cString: interface.ifa_name)
                if name == "en0" || name == "en1" {
                    var hostname = [CChar](repeating: 0, count: Int(NI_MAXHOST))
                    getnameinfo(interface.ifa_addr, socklen_t(interface.ifa_addr.pointee.sa_len),
                               &hostname, socklen_t(hostname.count), nil, 0, NI_NUMERICHOST)
                    address = String(cString: hostname)
                    break
                }
            }
            
            guard let next = interface.ifa_next else { break }
            ptr = next
        }
        
        return address
    }
    
    func getDefaultGateway() -> String? {
        let process = Process()
        process.executableURL = URL(fileURLWithPath: "/usr/sbin/netstat")
        process.arguments = ["-nr"]
        
        let pipe = Pipe()
        process.standardOutput = pipe
        process.standardError = Pipe()
        
        do {
            try process.run()
            process.waitUntilExit()
            
            let data = pipe.fileHandleForReading.readDataToEndOfFile()
            let output = String(data: data, encoding: .utf8) ?? ""
            
            for line in output.components(separatedBy: "\n") {
                if line.hasPrefix("default") {
                    let parts = line.split(separator: " ").map(String.init)
                    if parts.count >= 2 {
                        return parts[1]
                    }
                }
            }
        } catch {
            print("[ServerClient] Error getting default gateway: \(error)")
        }
        return nil
    }
    
    func getMACAddress() -> String? {
        var ifaddr: UnsafeMutablePointer<ifaddrs>?
        guard getifaddrs(&ifaddr) == 0, let firstAddr = ifaddr else { return nil }
        defer { freeifaddrs(ifaddr) }
        
        var ptr = firstAddr
        while true {
            let interface = ptr.pointee
            let name = String(cString: interface.ifa_name)
            
            if name == "en0" {
                let addrFamily = interface.ifa_addr.pointee.sa_family
                if addrFamily == UInt8(AF_LINK) {
                    let sdl = interface.ifa_addr.withMemoryRebound(to: sockaddr_dl.self, capacity: 1) { $0.pointee }
                    let macLength = Int(sdl.sdl_alen)
                    if macLength == 6 {
                        var macBytes = [UInt8](repeating: 0, count: 6)
                        let nameLen = Int(sdl.sdl_nlen)
                        withUnsafePointer(to: sdl.sdl_data) { dataPtr in
                            dataPtr.withMemoryRebound(to: UInt8.self, capacity: nameLen + macLength) { ptr in
                                for i in 0..<6 {
                                    macBytes[i] = ptr[nameLen + i]
                                }
                            }
                        }
                        return macBytes.map { String(format: "%02X", $0) }.joined(separator: ":")
                    }
                }
            }
            
            guard let next = interface.ifa_next else { break }
            ptr = next
        }
        return nil
    }
    
    func generateDeviceFingerprint() -> String? {
        var components: [String] = []
        
        if let mac = getMACAddress() {
            components.append(mac)
        }
        components.append(Foundation.ProcessInfo.processInfo.hostName)
        components.append("Darwin")
        
        // Get machine architecture
        var sysinfo = utsname()
        uname(&sysinfo)
        let machine = withUnsafePointer(to: &sysinfo.machine) {
            $0.withMemoryRebound(to: CChar.self, capacity: 1) { String(cString: $0) }
        }
        components.append(machine)
        
        let fingerprint = components.joined(separator: "|")
        return sha256(fingerprint).prefix(32).lowercased()
    }
    
    private func sha256(_ string: String) -> String {
        guard let data = string.data(using: .utf8) else { return "" }
        var hash = [UInt8](repeating: 0, count: Int(CC_SHA256_DIGEST_LENGTH))
        _ = data.withUnsafeBytes { CC_SHA256($0.baseAddress, CC_LONG(data.count), &hash) }
        return hash.map { String(format: "%02x", $0) }.joined()
    }
    
    func getWiFiInfo() -> (ssid: String?, bssid: String?, signalDbm: Int?, channel: Int?, band: String?, frequency: Int?) {
        // Use airport command to get WiFi info
        let airportPath = "/System/Library/PrivateFrameworks/Apple80211.framework/Versions/Current/Resources/airport"
        
        var ssid: String?
        var bssid: String?
        var signalDbm: Int?
        var channel: Int?
        var band: String?
        var frequency: Int?
        
        if FileManager.default.fileExists(atPath: airportPath) {
            let process = Process()
            process.executableURL = URL(fileURLWithPath: airportPath)
            process.arguments = ["-I"]
            
            let pipe = Pipe()
            process.standardOutput = pipe
            process.standardError = Pipe()
            
            do {
                try process.run()
                process.waitUntilExit()
                
                let data = pipe.fileHandleForReading.readDataToEndOfFile()
                let output = String(data: data, encoding: .utf8) ?? ""
                
                for line in output.components(separatedBy: "\n") {
                    let trimmed = line.trimmingCharacters(in: .whitespaces)
                    
                    if trimmed.hasPrefix("SSID:") {
                        ssid = trimmed.replacingOccurrences(of: "SSID: ", with: "").trimmingCharacters(in: .whitespaces)
                    } else if trimmed.hasPrefix("BSSID:") {
                        bssid = trimmed.replacingOccurrences(of: "BSSID: ", with: "").trimmingCharacters(in: .whitespaces).uppercased()
                    } else if trimmed.hasPrefix("agrCtlRSSI:") {
                        let val = trimmed.replacingOccurrences(of: "agrCtlRSSI: ", with: "").trimmingCharacters(in: .whitespaces)
                        signalDbm = Int(val)
                    } else if trimmed.hasPrefix("channel:") {
                        let val = trimmed.replacingOccurrences(of: "channel: ", with: "").trimmingCharacters(in: .whitespaces)
                        // Channel might be like "149,1" for DFS channels
                        let channelStr = val.components(separatedBy: ",").first ?? val
                        if let ch = Int(channelStr) {
                            channel = ch
                            if ch <= 14 {
                                band = "2.4 GHz"
                                frequency = ch == 14 ? 2484 : 2407 + (ch * 5)
                            } else {
                                band = "5 GHz"
                                frequency = 5000 + (ch * 5)
                            }
                        }
                    }
                }
            } catch {
                print("[ServerClient] Error getting WiFi info via airport: \(error)")
            }
        } else {
            // Fallback: use networksetup
            let process = Process()
            process.executableURL = URL(fileURLWithPath: "/usr/sbin/networksetup")
            process.arguments = ["-getairportnetwork", "en0"]
            
            let pipe = Pipe()
            process.standardOutput = pipe
            process.standardError = Pipe()
            
            do {
                try process.run()
                process.waitUntilExit()
                
                let data = pipe.fileHandleForReading.readDataToEndOfFile()
                let output = String(data: data, encoding: .utf8) ?? ""
                
                if output.contains("Current Wi-Fi Network:") {
                    ssid = output.components(separatedBy: "Current Wi-Fi Network: ").last?.trimmingCharacters(in: .whitespacesAndNewlines)
                }
            } catch {
                print("[ServerClient] Error getting WiFi info via networksetup: \(error)")
            }
        }
        
        return (ssid, bssid, signalDbm, channel, band, frequency)
    }
    
    /// Load fallback network config from bundled network_config.json
    private func loadNetworkConfig() -> (bssid: String, accessPointName: String) {
        let defaultBssid = "MAC-CLIENT-DEFAULT"
        let defaultAP = "macOS Client"
        
        // Try bundled config
        if let url = Bundle.main.url(forResource: "network_config", withExtension: "json") {
            do {
                let data = try Data(contentsOf: url)
                if let json = try JSONSerialization.jsonObject(with: data) as? [String: Any] {
                    let bssid = json["bssid"] as? String ?? defaultBssid
                    let ap = json["access_point_name"] as? String ?? defaultAP
                    return (bssid, ap)
                }
            } catch {
                print("[ServerClient] Error loading network_config.json: \(error)")
            }
        }
        
        // Try dev path
        let devPath = URL(fileURLWithPath: #file)
            .deletingLastPathComponent()
            .deletingLastPathComponent()
            .appendingPathComponent("config")
            .appendingPathComponent("network_config.json")
        
        if FileManager.default.fileExists(atPath: devPath.path) {
            do {
                let data = try Data(contentsOf: devPath)
                if let json = try JSONSerialization.jsonObject(with: data) as? [String: Any] {
                    let bssid = json["bssid"] as? String ?? defaultBssid
                    let ap = json["access_point_name"] as? String ?? defaultAP
                    return (bssid, ap)
                }
            } catch {
                print("[ServerClient] Error loading dev network_config.json: \(error)")
            }
        }
        
        return (defaultBssid, defaultAP)
    }
    
    func getNetworkDetails() -> NetworkDetails {
        let wifi = getWiFiInfo()
        let networkConfig = loadNetworkConfig()
        
        // Use real BSSID if available, otherwise use configured fallback
        let effectiveBssid = wifi.bssid ?? networkConfig.bssid
        let effectiveSsid = wifi.ssid ?? networkConfig.accessPointName
        
        return NetworkDetails(
            ssid: effectiveSsid,
            bssid: effectiveBssid,
            signalDbm: wifi.signalDbm,
            interface_: "Wi-Fi",  // Use human-readable name like Windows does
            band: wifi.band,
            localIp: getLocalIP(),
            defaultGatewayIp: getDefaultGateway(),
            deviceFingerprint: generateDeviceFingerprint(),
            macAddress: getMACAddress(),
            channel: wifi.channel,
            frequency: wifi.frequency
        )
    }
    
    // MARK: - API Calls
    
    func checkConnection() async -> Bool {
        guard let url = URL(string: "\(baseURL)/api/client/ping") else {
            isOnline = false
            lastError = "Invalid server URL"
            return false
        }
        
        do {
            var request = URLRequest(url: url, timeoutInterval: 5)
            request.httpMethod = "GET"
            
            let (_, response) = try await session.data(for: request)
            let httpResponse = response as? HTTPURLResponse
            isOnline = httpResponse?.statusCode == 200
            if isOnline { lastError = nil }
            return isOnline
        } catch {
            isOnline = false
            lastError = "Cannot connect to server. Check your internet connection."
            return false
        }
    }
    
    func getFlaglist(currentVersion: Int = 0) async -> (needsUpdate: Bool, programs: [String]?, software: [String]?, version: Int?, autoReport: AutoReportSettings?) {
        guard let url = URL(string: "\(baseURL)/api/client/flaglist?version=\(currentVersion)") else {
            lastError = "Invalid server URL"
            return (false, nil, nil, nil, nil)
        }
        
        do {
            var request = URLRequest(url: url, timeoutInterval: timeout)
            request.httpMethod = "GET"
            
            let (data, response) = try await session.data(for: request)
            let httpResponse = response as? HTTPURLResponse
            
            guard httpResponse?.statusCode == 200 else {
                lastError = "Server error: \(httpResponse?.statusCode ?? 0)"
                return (false, nil, nil, nil, nil)
            }
            
            let flaglistResponse = try JSONDecoder().decode(FlaglistResponse.self, from: data)
            isOnline = true
            lastError = nil
            
            return (
                flaglistResponse.needsUpdate,
                flaglistResponse.programs,
                flaglistResponse.software,
                flaglistResponse.version,
                flaglistResponse.autoReport
            )
        } catch {
            isOnline = false
            lastError = "Error fetching flaglist: \(error.localizedDescription)"
            return (false, nil, nil, nil, nil)
        }
    }
    
    func submitData(name: String, rollNumber: String, email: String,
                    allProcesses: [ProcessItem], allSoftware: [SoftwareInfo]) async -> (success: Bool, message: String, submissionId: String?) {
        guard let url = URL(string: "\(baseURL)/api/client/submit") else {
            lastError = "Invalid server URL"
            return (false, "Invalid server URL", nil)
        }
        
        let networkDetails = getNetworkDetails()
        
        let payload = SubmitPayload(
            name: name,
            rollNumber: rollNumber,
            email: email,
            ipAddress: networkDetails.localIp ?? getLocalIP(),
            buildHash: buildHash,
            platform: "Darwin",
            processes: allProcesses,
            software: allSoftware,
            networkDetails: networkDetails
        )
        
        do {
            var request = URLRequest(url: url, timeoutInterval: timeout)
            request.httpMethod = "POST"
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
            
            let encoder = JSONEncoder()
            request.httpBody = try encoder.encode(payload)
            
            let (data, response) = try await session.data(for: request)
            let httpResponse = response as? HTTPURLResponse
            
            if httpResponse?.statusCode == 200 {
                let submitResponse = try JSONDecoder().decode(SubmitResponse.self, from: data)
                isOnline = true
                lastError = nil
                return (true, submitResponse.message ?? "Submitted successfully", submitResponse.submissionId)
            } else {
                let submitResponse = try? JSONDecoder().decode(SubmitResponse.self, from: data)
                let errorMsg = submitResponse?.message ?? submitResponse?.error ?? "Submission failed (HTTP \(httpResponse?.statusCode ?? 0))"
                lastError = errorMsg
                return (false, errorMsg, nil)
            }
        } catch {
            isOnline = false
            let errorMsg = "Submission error: \(error.localizedDescription)"
            lastError = errorMsg
            return (false, errorMsg, nil)
        }
    }
}
