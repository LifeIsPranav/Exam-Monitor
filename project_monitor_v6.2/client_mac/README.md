# Exam Monitor - macOS Client

Native Swift/SwiftUI client for the Exam Monitor system on macOS.

## Features

- **Process Monitoring**: Detects running processes and flags unauthorized remote desktop / screen sharing applications
- **Software Monitoring**: Scans installed applications (`/Applications` + `system_profiler`) and flags unauthorized software 
- **Server Sync**: Fetches the latest flagged programs/software lists from the server
- **Data Submission**: Sends complete process and software scan results to the monitoring server
- **Auto-Report**: Silent automatic periodic reporting (configurable from admin panel)
- **Network Details**: Collects WiFi SSID, BSSID, signal strength, channel, IP, MAC address, and device fingerprint
- **VM Detection**: Detects virtual machine environments using multiple methods (hardware model, system profiler, MAC prefix, IOKit, running processes)
- **Keyboard Shortcuts**: ⌘R to refresh, ⌘S to send data

## Requirements

- macOS 13.0 (Ventura) or later
- Xcode Command Line Tools (`xcode-select --install`)

## Building

```bash
chmod +x build.sh
./build.sh
```

The resulting app bundle will be at `build/ExamMonitor.app`.

## Running

```bash
open build/ExamMonitor.app
```

## Architecture

```
ExamMonitor/
├── App/
│   └── ExamMonitorApp.swift          # @main entry point
├── Models/
│   ├── Models.swift                  # Data models (ProcessItem, SoftwareInfo, NetworkDetails, etc.)
│   └── AppState.swift                # Observable app state / view model
├── Services/
│   ├── ConfigManager.swift           # Settings & flaglist persistence
│   ├── ServerClient.swift            # HTTP API client (ping, flaglist, submit)
│   ├── ProcessMonitor.swift          # Running process detection (NSWorkspace + ps)
│   ├── SoftwareMonitor.swift         # Installed software detection (/Applications + system_profiler)
│   └── VMDetector.swift              # Virtual machine detection
├── Views/
│   ├── ContentView.swift             # Root view (login/dashboard switch)
│   ├── LoginView.swift               # User info collection screen
│   └── DashboardView.swift           # Main monitoring dashboard
├── config/
│   ├── settings.json                 # Default configuration
│   └── build_info.json               # Build hash & version
└── Info.plist                        # App bundle metadata
```

## Server API Endpoints

The client communicates with these server endpoints:

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/client/ping` | Connection check |
| GET | `/api/client/flaglist?version=N` | Fetch flagged programs/software lists |
| POST | `/api/client/submit` | Submit scan data |

## Configuration

Settings are stored in `~/Library/Application Support/ExamMonitor/settings.json` after first run. The bundled `config/settings.json` provides defaults.

Key settings:
- `server_url`: Backend server URL (e.g., `http://10.2.44.10:5000`)
- `flagged_programs`: List of process names to flag
- `flagged_software`: List of software names to flag
