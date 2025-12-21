# ExamCleaner - Process Monitor

A Python script to monitor running processes on your Windows computer and detect flagged programs.

## Features

- **View all running processes** with details (PID, name, status, CPU%, memory usage)
- **Sort processes** by name, CPU usage, or memory usage
- **Detect flagged programs** that you configure
- **Manage flagged programs list** - add or remove programs to monitor
- **Persistent configuration** - flagged programs are saved in a JSON file

## Installation

1. Install Python (if not already installed)
2. Install required dependencies:
```bash
pip install -r requirements.txt
```

## Usage

Run the script:
```bash
python process_monitor.py
```

### Menu Options

1. **Show all running processes** - Lists all processes sorted by name
2. **Show by CPU usage** - Lists processes sorted by CPU consumption
3. **Show by Memory usage** - Lists processes sorted by memory consumption
4. **Detect flagged processes** - Checks if any flagged programs are running
5. **View flagged programs list** - Shows your current flagged programs
6. **Add program to flagged list** - Add a new program name to monitor
7. **Remove program from flagged list** - Remove a program from monitoring
8. **Exit** - Close the application

## Configuration

Flagged programs are stored in `flagged_programs.json`. You can either:
- Use the interactive menu (options 6 & 7)
- Manually edit the JSON file

### Example flagged_programs.json
```json
[
    "chrome.exe",
    "discord",
    "telegram",
    "whatsapp"
]
```

## How Flagging Works

The script checks if the flagged program name appears in:
- The process name (e.g., `chrome.exe`)
- The executable path (e.g., `C:\Program Files\Discord\Discord.exe`)

This makes detection flexible - you can flag by partial names like "discord" to catch "Discord.exe" or "DiscordPTB.exe".

## Use Cases

- **Exam proctoring** - Monitor for unauthorized applications during tests
- **Parental controls** - Track when specific programs are running
- **System administration** - Monitor critical processes
- **Personal productivity** - Track distracting applications

## Notes

- Requires appropriate permissions to view all processes
- Some system processes may require administrator privileges
- CPU percentage may show 0.0 on first run (needs time to measure)
