import Foundation
import SwiftUI
import Combine

/// Main application state observable object.
@MainActor
class AppState: ObservableObject {
    // MARK: - Published Properties
    
    @Published var isLoggedIn = false
    @Published var userName = ""
    @Published var userRollNumber = ""
    @Published var userEmail = ""
    
    @Published var isOnline = false
    @Published var isScanning = false
    @Published var isSending = false
    @Published var lastScanTime: Date?
    
    @Published var flaggedProcesses: [ProcessItem] = []
    @Published var flaggedSoftware: [SoftwareInfo] = []
    
    @Published var statusMessage = "Click 'Refresh Scan' to check for flagged items"
    @Published var statusIsError = false
    
    @Published var alertTitle = ""
    @Published var alertMessage = ""
    @Published var showAlert = false
    @Published var showConfirmation = false
    @Published var confirmationMessage = ""
    
    @Published var showVMAlert = false
    
    // MARK: - Private Properties
    
    private var serverClient: ServerClient!
    private var processMonitor: ProcessMonitor!
    private var softwareMonitor: SoftwareMonitor!
    
    // Auto-report
    private var autoReportEnabled = true
    private var autoReportInterval: Int = 30 // minutes
    private var autoReportFrequency: Int = 3
    private var autoReportCount = 0
    private var autoReportTimer: Timer?
    
    // Pending send data (for confirmation flow)
    private var pendingProcesses: [ProcessItem] = []
    private var pendingSoftware: [SoftwareInfo] = []
    
    // MARK: - Initialization
    
    init() {
        let config = ConfigManager.shared
        serverClient = ServerClient(baseURL: config.serverUrl)
        processMonitor = ProcessMonitor(flaggedPrograms: config.flaggedPrograms)
        softwareMonitor = SoftwareMonitor(flaggedSoftware: config.flaggedSoftware)
    }
    
    // MARK: - VM Check
    
    func checkForVM() {
        print("[AppState] Checking for virtual machine...")
        if VMDetector.isRunningOnVM(sensitivity: 2) {
            print("[AppState] VM DETECTED!")
            showVMAlert = true
        } else {
            print("[AppState] Physical machine confirmed.")
        }
    }
    
    func checkForVMAsync() async {
        let isVM = await Task.detached {
            VMDetector.isRunningOnVM(sensitivity: 2)
        }.value
        print("[AppState] VM check result: \(isVM)")
        if isVM {
            showVMAlert = true
        }
    }
    
    // MARK: - Login
    
    func login(name: String, rollNumber: String, email: String) {
        userName = name.trimmingCharacters(in: .whitespaces)
        userRollNumber = rollNumber.trimmingCharacters(in: .whitespaces)
        userEmail = email.trimmingCharacters(in: .whitespaces)
        isLoggedIn = true
        
        // Start initial load
        Task {
            await initialLoad()
        }
    }
    
    // MARK: - Initial Load
    
    func initialLoad() async {
        let online = await serverClient.checkConnection()
        isOnline = online
        
        if online {
            // Force sync flaglist from server
            let (_, programs, software, version, autoReport) = await serverClient.getFlaglist(currentVersion: 0)
            
            if let programs = programs, let software = software, let version = version {
                ConfigManager.shared.updateFromServer(programs: programs, software: software, version: version)
                processMonitor.updateFlaggedList(programs)
                softwareMonitor.updateFlaggedList(software)
            }
            
            if let ar = autoReport {
                autoReportEnabled = ar.enabled
                autoReportInterval = ar.intervalMinutes
                autoReportFrequency = ar.frequency
            }
            
            if autoReportEnabled {
                startAutoReportTimer()
            }
        }
        
        // Do initial scan
        await refreshData()
    }
    
    // MARK: - Refresh Scan
    
    func refreshData() async {
        guard !isScanning else { return }
        isScanning = true
        statusMessage = "Scanning..."
        statusIsError = false
        
        // Sync flaglist if online
        let online = await serverClient.checkConnection()
        isOnline = online
        
        if online {
            let (_, programs, software, version, autoReport) = await serverClient.getFlaglist(currentVersion: 0)
            
            if let programs = programs, let software = software, let version = version {
                ConfigManager.shared.updateFromServer(programs: programs, software: software, version: version)
                processMonitor.updateFlaggedList(programs)
                softwareMonitor.updateFlaggedList(software)
            }
            
            if let ar = autoReport {
                autoReportEnabled = ar.enabled
                autoReportInterval = ar.intervalMinutes
                autoReportFrequency = ar.frequency
                
                if autoReportEnabled && autoReportTimer == nil && autoReportCount < autoReportFrequency {
                    startAutoReportTimer()
                }
            }
        }
        
        // Scan on background thread
        let (flagProcs, flagSoft) = await Task.detached { [processMonitor, softwareMonitor] () -> ([ProcessItem], [SoftwareInfo]) in
            let procs = processMonitor!.getFlaggedProcesses()
            let soft = softwareMonitor!.getFlaggedSoftware()
            return (procs, soft)
        }.value
        
        flaggedProcesses = flagProcs
        flaggedSoftware = flagSoft
        lastScanTime = Date()
        isScanning = false
        
        let totalFlagged = flagProcs.count + flagSoft.count
        if totalFlagged == 0 {
            statusMessage = "✓ No flagged items detected - Your system is ready for the exam"
            statusIsError = false
        } else {
            statusMessage = "⚠ \(totalFlagged) flagged item(s) detected - Please close/uninstall them before the exam"
            statusIsError = true
        }
    }
    
    // MARK: - Send Data
    
    func sendData() async {
        guard !isSending else { return }
        
        guard !userName.isEmpty, !userRollNumber.isEmpty, !userEmail.isEmpty else {
            showAlertMessage(title: "Information Required", message: "Please ensure all your information is filled in correctly.")
            return
        }
        
        // Check connection
        let online = await serverClient.checkConnection()
        isOnline = online
        
        guard online else {
            showAlertMessage(title: "Connection Error", message: "Cannot connect to server.\n\nPlease check your internet connection and try again.")
            return
        }
        
        isSending = true
        
        // Sync flaglist before scanning
        let (_, programs, software, version, _) = await serverClient.getFlaglist(currentVersion: 0)
        if let programs = programs, let software = software, let version = version {
            ConfigManager.shared.updateFromServer(programs: programs, software: software, version: version)
            processMonitor.updateFlaggedList(programs)
            softwareMonitor.updateFlaggedList(software)
            isOnline = true
        }
        
        // Get ALL data on background thread
        let (allProcs, allSoft) = await Task.detached { [processMonitor, softwareMonitor] () -> ([ProcessItem], [SoftwareInfo]) in
            let procs = processMonitor!.getAllProcesses()
            let soft = softwareMonitor!.getInstalledSoftware()
            return (procs, soft)
        }.value
        
        // Update flagged display
        let flagProcs = allProcs.filter { $0.flagged }
        let flagSoft = allSoft.filter { $0.flagged }
        flaggedProcesses = flagProcs
        flaggedSoftware = flagSoft
        lastScanTime = Date()
        
        let totalFlagged = flagProcs.count + flagSoft.count
        if totalFlagged == 0 {
            statusMessage = "✓ No flagged items detected - Your system is ready for the exam"
            statusIsError = false
        } else {
            statusMessage = "⚠ \(totalFlagged) flagged item(s) detected"
            statusIsError = true
        }
        
        if totalFlagged > 0 {
            // Store pending data and show confirmation
            pendingProcesses = allProcs
            pendingSoftware = allSoft
            confirmationMessage = "Warning: \(totalFlagged) flagged item(s) detected!\n\n• \(flagProcs.count) flagged process(es) running\n• \(flagSoft.count) flagged software installed\n\nDo you still want to submit your data?\n(This information will be sent to the administrator)"
            showConfirmation = true
        } else {
            await doSend(allProcesses: allProcs, allSoftware: allSoft)
        }
    }
    
    func confirmSend() {
        Task {
            await doSend(allProcesses: pendingProcesses, allSoftware: pendingSoftware)
        }
    }
    
    func cancelSend() {
        isSending = false
        pendingProcesses = []
        pendingSoftware = []
    }
    
    private func doSend(allProcesses: [ProcessItem], allSoftware: [SoftwareInfo]) async {
        let (success, message, _) = await serverClient.submitData(
            name: userName,
            rollNumber: userRollNumber,
            email: userEmail,
            allProcesses: allProcesses,
            allSoftware: allSoftware
        )
        
        isSending = false
        pendingProcesses = []
        pendingSoftware = []
        
        if success {
            showAlertMessage(title: "Success", message: "Your data has been submitted successfully!")
        } else {
            showAlertMessage(title: "Submission Failed", message: "Failed to submit data:\n\n\(message)")
        }
    }
    
    // MARK: - Auto Report
    
    private func startAutoReportTimer() {
        autoReportTimer?.invalidate()
        
        guard autoReportEnabled, autoReportCount < autoReportFrequency else { return }
        
        let interval = TimeInterval(autoReportInterval * 60)
        autoReportTimer = Timer.scheduledTimer(withTimeInterval: interval, repeats: false) { [weak self] _ in
            Task { @MainActor [weak self] in
                await self?.autoReportTrigger()
            }
        }
    }
    
    private func autoReportTrigger() async {
        guard autoReportEnabled, autoReportCount < autoReportFrequency else { return }
        guard !userEmail.isEmpty, userEmail.contains("@") else {
            startAutoReportTimer()
            return
        }
        
        await silentSend()
        startAutoReportTimer()
    }
    
    private func silentSend() async {
        let online = await serverClient.checkConnection()
        guard online else { return }
        
        // Sync flaglist
        let (_, programs, software, _, autoReport) = await serverClient.getFlaglist(currentVersion: 0)
        if let programs = programs, let software = software {
            processMonitor.updateFlaggedList(programs)
            softwareMonitor.updateFlaggedList(software)
        }
        
        if let ar = autoReport {
            autoReportEnabled = ar.enabled
            autoReportInterval = ar.intervalMinutes
            autoReportFrequency = ar.frequency
            if !autoReportEnabled { return }
        }
        
        let (allProcs, allSoft) = await Task.detached { [processMonitor, softwareMonitor] () -> ([ProcessItem], [SoftwareInfo]) in
            let procs = processMonitor!.getAllProcesses()
            let soft = softwareMonitor!.getInstalledSoftware()
            return (procs, soft)
        }.value
        
        let (success, _, _) = await serverClient.submitData(
            name: userName,
            rollNumber: userRollNumber,
            email: userEmail,
            allProcesses: allProcs,
            allSoftware: allSoft
        )
        
        if success {
            autoReportCount += 1
            
            // Update UI with latest scan
            let flagProcs = allProcs.filter { $0.flagged }
            let flagSoft = allSoft.filter { $0.flagged }
            flaggedProcesses = flagProcs
            flaggedSoftware = flagSoft
            lastScanTime = Date()
        }
    }
    
    // MARK: - Helpers
    
    private func showAlertMessage(title: String, message: String) {
        alertTitle = title
        alertMessage = message
        showAlert = true
    }
    
    var lastScanTimeFormatted: String {
        guard let time = lastScanTime else { return "Never" }
        let formatter = DateFormatter()
        formatter.dateFormat = "HH:mm:ss"
        return formatter.string(from: time)
    }
}
