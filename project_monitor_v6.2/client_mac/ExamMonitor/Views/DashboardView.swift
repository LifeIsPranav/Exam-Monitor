import SwiftUI

/// Main dashboard view - shown after login.
struct DashboardView: View {
    @EnvironmentObject var appState: AppState
    
    var body: some View {
        VStack(spacing: 0) {
            // Header
            headerView
            
            // Content
            ScrollView {
                VStack(spacing: 16) {
                    // Controls bar
                    controlsBar
                    
                    // Status bar
                    statusBar
                    
                    // Two-column layout
                    HStack(alignment: .top, spacing: 12) {
                        processesSection
                        softwareSection
                    }
                    
                    Divider()
                    
                    // Footer with user info and send button
                    footerView
                }
                .padding(20)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color(hex: "f8f9fa"))
        .alert(appState.alertTitle, isPresented: $appState.showAlert) {
            Button("OK", role: .cancel) {}
        } message: {
            Text(appState.alertMessage)
        }
        .alert("Confirm Submission", isPresented: $appState.showConfirmation) {
            Button("Cancel", role: .cancel) {
                appState.cancelSend()
            }
            Button("Submit Anyway") {
                appState.confirmSend()
            }
        } message: {
            Text(appState.confirmationMessage)
        }
    }
    
    // MARK: - Header
    
    private var headerView: some View {
        HStack {
            Text("Exam Monitor")
                .font(.system(size: 20, weight: .bold))
                .foregroundColor(.white)
            
            Spacer()
            
            // Connection status
            HStack(spacing: 6) {
                Circle()
                    .fill(appState.isOnline ? Color(hex: "40c057") : Color(hex: "868e96"))
                    .frame(width: 8, height: 8)
                
                Text(appState.isOnline ? "Connected to server" : "Offline mode")
                    .font(.system(size: 11))
                    .foregroundColor(.white.opacity(0.9))
            }
        }
        .padding(.horizontal, 24)
        .padding(.vertical, 16)
        .background(Color(hex: "1a1a2e"))
    }
    
    // MARK: - Controls Bar
    
    private var controlsBar: some View {
        HStack {
            // Refresh button
            Button(action: {
                Task { await appState.refreshData() }
            }) {
                HStack(spacing: 6) {
                    Image(systemName: "arrow.clockwise")
                        .font(.system(size: 12))
                    Text("Refresh Scan")
                        .font(.system(size: 12))
                }
                .foregroundColor(.white)
                .padding(.horizontal, 16)
                .padding(.vertical, 10)
                .background(Color(hex: "1a1a2e"))
                .cornerRadius(10)
            }
            .buttonStyle(.plain)
            .disabled(appState.isScanning)
            .opacity(appState.isScanning ? 0.6 : 1)
            
            Spacer()
            
            // Last scan time
            Text("Last scan: \(appState.lastScanTimeFormatted)")
                .font(.system(size: 11))
                .foregroundColor(Color(hex: "868e96"))
        }
    }
    
    // MARK: - Status Bar
    
    private var statusBar: some View {
        HStack {
            if appState.isScanning {
                ProgressView()
                    .scaleEffect(0.7)
                    .padding(.trailing, 4)
            }
            
            Text(appState.statusMessage)
                .font(.system(size: 12))
                .foregroundColor(appState.statusIsError ? Color(hex: "fa5252") : Color(hex: "40c057"))
        }
        .frame(maxWidth: .infinity)
        .padding(12)
        .background(
            RoundedRectangle(cornerRadius: 10)
                .fill(Color.white)
                .shadow(color: Color.black.opacity(0.03), radius: 4, y: 1)
        )
        .overlay(
            RoundedRectangle(cornerRadius: 10)
                .stroke(Color(hex: "e9ecef"), lineWidth: 1)
        )
    }
    
    // MARK: - Processes Section
    
    private var processesSection: some View {
        VStack(alignment: .leading, spacing: 0) {
            // Title
            HStack {
                Image(systemName: "gearshape.2.fill")
                    .font(.system(size: 12))
                    .foregroundColor(Color(hex: "1a1a2e"))
                Text("Flagged Processes")
                    .font(.system(size: 13, weight: .bold))
                    .foregroundColor(Color(hex: "1a1a2e"))
                
                Spacer()
                
                Text("\(appState.flaggedProcesses.count) found")
                    .font(.system(size: 11))
                    .foregroundColor(Color(hex: "868e96"))
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 14)
            
            Divider()
            
            // Table header
            HStack {
                Text("Process Name")
                    .font(.system(size: 10, weight: .semibold))
                    .foregroundColor(Color(hex: "1a1a2e"))
                    .frame(maxWidth: .infinity, alignment: .leading)
                
                Text("Status")
                    .font(.system(size: 10, weight: .semibold))
                    .foregroundColor(Color(hex: "1a1a2e"))
                    .frame(width: 80, alignment: .leading)
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 8)
            .background(Color(hex: "f1f3f5"))
            
            // Table rows
            if appState.flaggedProcesses.isEmpty {
                Text("No flagged processes detected")
                    .font(.system(size: 11))
                    .foregroundColor(Color(hex: "868e96"))
                    .frame(maxWidth: .infinity, alignment: .center)
                    .padding(.vertical, 20)
            } else {
                ForEach(appState.flaggedProcesses) { process in
                    HStack {
                        Text(process.name)
                            .font(.system(size: 11))
                            .foregroundColor(Color(hex: "495057"))
                            .frame(maxWidth: .infinity, alignment: .leading)
                        
                        Text(process.status)
                            .font(.system(size: 11))
                            .foregroundColor(Color(hex: "495057"))
                            .frame(width: 80, alignment: .leading)
                    }
                    .padding(.horizontal, 16)
                    .padding(.vertical, 8)
                    .background(Color(hex: "fff5f5"))
                    
                    Divider().padding(.horizontal, 16)
                }
            }
        }
        .background(
            RoundedRectangle(cornerRadius: 12)
                .fill(Color.white)
                .shadow(color: Color.black.opacity(0.03), radius: 4, y: 1)
        )
        .overlay(
            RoundedRectangle(cornerRadius: 12)
                .stroke(Color(hex: "e9ecef"), lineWidth: 1)
        )
    }
    
    // MARK: - Software Section
    
    private var softwareSection: some View {
        VStack(alignment: .leading, spacing: 0) {
            // Title
            HStack {
                Image(systemName: "app.badge.fill")
                    .font(.system(size: 12))
                    .foregroundColor(Color(hex: "1a1a2e"))
                Text("Flagged Software")
                    .font(.system(size: 13, weight: .bold))
                    .foregroundColor(Color(hex: "1a1a2e"))
                
                Spacer()
                
                Text("\(appState.flaggedSoftware.count) found")
                    .font(.system(size: 11))
                    .foregroundColor(Color(hex: "868e96"))
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 14)
            
            Divider()
            
            // Table header
            HStack {
                Text("Software Name")
                    .font(.system(size: 10, weight: .semibold))
                    .foregroundColor(Color(hex: "1a1a2e"))
                    .frame(maxWidth: .infinity, alignment: .leading)
                
                Text("Version")
                    .font(.system(size: 10, weight: .semibold))
                    .foregroundColor(Color(hex: "1a1a2e"))
                    .frame(width: 80, alignment: .leading)
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 8)
            .background(Color(hex: "f1f3f5"))
            
            // Table rows
            if appState.flaggedSoftware.isEmpty {
                Text("No flagged software detected")
                    .font(.system(size: 11))
                    .foregroundColor(Color(hex: "868e96"))
                    .frame(maxWidth: .infinity, alignment: .center)
                    .padding(.vertical, 20)
            } else {
                ForEach(appState.flaggedSoftware) { software in
                    HStack {
                        Text(software.name)
                            .font(.system(size: 11))
                            .foregroundColor(Color(hex: "495057"))
                            .frame(maxWidth: .infinity, alignment: .leading)
                        
                        Text(software.version.isEmpty ? "-" : software.version)
                            .font(.system(size: 11))
                            .foregroundColor(Color(hex: "495057"))
                            .frame(width: 80, alignment: .leading)
                    }
                    .padding(.horizontal, 16)
                    .padding(.vertical, 8)
                    .background(Color(hex: "fff5f5"))
                    
                    Divider().padding(.horizontal, 16)
                }
            }
        }
        .background(
            RoundedRectangle(cornerRadius: 12)
                .fill(Color.white)
                .shadow(color: Color.black.opacity(0.03), radius: 4, y: 1)
        )
        .overlay(
            RoundedRectangle(cornerRadius: 12)
                .stroke(Color(hex: "e9ecef"), lineWidth: 1)
        )
    }
    
    // MARK: - Footer
    
    private var footerView: some View {
        HStack(spacing: 16) {
            // User info (read-only)
            HStack(spacing: 12) {
                VStack(alignment: .leading, spacing: 2) {
                    Text("Name:")
                        .font(.system(size: 10))
                        .foregroundColor(Color(hex: "868e96"))
                    Text(appState.userName)
                        .font(.system(size: 11))
                        .foregroundColor(Color(hex: "495057"))
                        .padding(.horizontal, 8)
                        .padding(.vertical, 4)
                        .background(Color(hex: "f1f3f5"))
                        .cornerRadius(6)
                }
                
                VStack(alignment: .leading, spacing: 2) {
                    Text("Roll No:")
                        .font(.system(size: 10))
                        .foregroundColor(Color(hex: "868e96"))
                    Text(appState.userRollNumber)
                        .font(.system(size: 11))
                        .foregroundColor(Color(hex: "495057"))
                        .padding(.horizontal, 8)
                        .padding(.vertical, 4)
                        .background(Color(hex: "f1f3f5"))
                        .cornerRadius(6)
                }
                
                VStack(alignment: .leading, spacing: 2) {
                    Text("Email:")
                        .font(.system(size: 10))
                        .foregroundColor(Color(hex: "868e96"))
                    Text(appState.userEmail)
                        .font(.system(size: 11))
                        .foregroundColor(Color(hex: "495057"))
                        .padding(.horizontal, 8)
                        .padding(.vertical, 4)
                        .background(Color(hex: "f1f3f5"))
                        .cornerRadius(6)
                }
            }
            
            Spacer()
            
            // Send button
            Button(action: {
                Task { await appState.sendData() }
            }) {
                HStack(spacing: 6) {
                    if appState.isSending {
                        ProgressView()
                            .scaleEffect(0.6)
                            .frame(width: 12, height: 12)
                    } else {
                        Image(systemName: "paperplane.fill")
                            .font(.system(size: 12))
                    }
                    Text(appState.isSending ? "Sending..." : "Send Data")
                        .font(.system(size: 13, weight: .bold))
                }
                .foregroundColor(.white)
                .padding(.horizontal, 20)
                .padding(.vertical, 12)
                .background(Color(hex: "40c057"))
                .cornerRadius(10)
            }
            .buttonStyle(.plain)
            .disabled(appState.isSending || appState.isScanning)
            .opacity((appState.isSending || appState.isScanning) ? 0.6 : 1)
        }
    }
}
