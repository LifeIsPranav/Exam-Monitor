import Foundation
import IOKit

/// Detects virtual machine environments on macOS using multiple methods.
class VMDetector {
    
    static let vmSignatures = [
        "vmware", "virtualbox", "vbox", "qemu", "kvm",
        "hyper-v", "parallels", "virtual", "bochs", "bhyve", "xen"
    ]
    
    static let vmMACPrefixes = [
        "00:05:69", "00:0C:29", "00:1C:14", "00:50:56",  // VMware
        "08:00:27",                                         // VirtualBox
        "00:15:5D",                                         // Hyper-V
        "00:16:3E",                                         // Xen
        "52:54:00",                                         // QEMU/KVM
        "00:1C:42",                                         // Parallels
    ]
    
    /// Check if running on a virtual machine.
    /// - Parameter sensitivity: Number of positive checks required (1-5). Lower = more sensitive.
    /// - Returns: true if VM detected
    static func isRunningOnVM(sensitivity: Int = 2) -> Bool {
        // All checks here are fast (sysctl, ifaddrs, quick ps) — no slow subprocess calls
        let checks = [
            checkHardwareModel(),
            checkSysctlVM(),
            checkVMProcesses(),
            checkMACAddress(),
            checkBoardId()
        ]
        
        let positiveCount = checks.filter { $0 }.count
        print("[VMDetector] Results: model=\(checks[0]), sysctl=\(checks[1]), processes=\(checks[2]), mac=\(checks[3]), board=\(checks[4]) | positive=\(positiveCount)/\(sensitivity)")
        
        return positiveCount >= sensitivity
    }
    
    /// Check hardware model identifier for VM signatures.
    private static func checkHardwareModel() -> Bool {
        var size = 0
        sysctlbyname("hw.model", nil, &size, nil, 0)
        var model = [CChar](repeating: 0, count: size)
        sysctlbyname("hw.model", &model, &size, nil, 0)
        let modelStr = String(cString: model).lowercased()
        
        for sig in vmSignatures {
            if modelStr.contains(sig) { return true }
        }
        return false
    }
    
    /// Check sysctl for VM indicators (fast, no subprocess).
    private static func checkSysctlVM() -> Bool {
        // Check kern.hv_vmm_present (hypervisor flag)
        var hvPresent: Int32 = 0
        var size = MemoryLayout<Int32>.size
        if sysctlbyname("kern.hv_vmm_present", &hvPresent, &size, nil, 0) == 0 && hvPresent == 1 {
            // On Apple Silicon Macs, this can be 1 for Rosetta; check manufacturer too
            var mSize = 0
            sysctlbyname("machdep.cpu.brand_string", nil, &mSize, nil, 0)
            var cpuBrand = [CChar](repeating: 0, count: mSize)
            sysctlbyname("machdep.cpu.brand_string", &cpuBrand, &mSize, nil, 0)
            let brand = String(cString: cpuBrand).lowercased()
            for sig in vmSignatures {
                if brand.contains(sig) { return true }
            }
        }
        return false
    }
    
    /// Check for VM-specific processes.
    private static func checkVMProcesses() -> Bool {
        let vmProcesses = [
            "vmware-tools", "vmtoolsd", "vmwaretray",
            "VBoxClient", "VBoxService", "VBoxTray",
            "prl_tools", "prl_cc", "prl_disp_service",
            "qemu-ga", "qemu-system",
            "xenservice"
        ]
        
        let process = Process()
        process.executableURL = URL(fileURLWithPath: "/bin/ps")
        process.arguments = ["-axo", "comm"]
        
        let pipe = Pipe()
        process.standardOutput = pipe
        process.standardError = Pipe()
        
        do {
            try process.run()
            process.waitUntilExit()
            
            let data = pipe.fileHandleForReading.readDataToEndOfFile()
            let output = (String(data: data, encoding: .utf8) ?? "").lowercased()
            
            for vmProc in vmProcesses {
                if output.contains(vmProc.lowercased()) { return true }
            }
        } catch {
            print("[VMDetector] Error checking processes: \(error)")
        }
        return false
    }
    
    /// Check MAC address for VM prefixes.
    private static func checkMACAddress() -> Bool {
        var ifaddr: UnsafeMutablePointer<ifaddrs>?
        guard getifaddrs(&ifaddr) == 0, let firstAddr = ifaddr else { return false }
        defer { freeifaddrs(ifaddr) }
        
        var ptr = firstAddr
        while true {
            let interface = ptr.pointee
            let name = String(cString: interface.ifa_name)
            
            if name == "en0" && interface.ifa_addr.pointee.sa_family == UInt8(AF_LINK) {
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
                    let macStr = macBytes.prefix(3).map { String(format: "%02X", $0) }.joined(separator: ":")
                    
                    for prefix in vmMACPrefixes {
                        if macStr.uppercased() == prefix.uppercased() { return true }
                    }
                }
            }
            
            guard let next = interface.ifa_next else { break }
            ptr = next
        }
        return false
    }
    
    /// Check board-id / platform via sysctl (fast, no subprocess).
    private static func checkBoardId() -> Bool {
        // Check IOPlatformExpertDevice product-name via sysctl
        let keys = ["hw.target", "hw.product"]
        for key in keys {
            var size = 0
            if sysctlbyname(key, nil, &size, nil, 0) == 0 && size > 0 {
                var value = [CChar](repeating: 0, count: size)
                sysctlbyname(key, &value, &size, nil, 0)
                let str = String(cString: value).lowercased()
                for sig in vmSignatures {
                    if str.contains(sig) { return true }
                }
            }
        }
        return false
    }
}
