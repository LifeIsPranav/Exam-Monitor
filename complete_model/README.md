# System Monitor

A modern, intuitive desktop application for monitoring running processes and installed software on Windows.

## Features

### 📊 Dashboard
- Overview of all processes and software
- Quick stats showing total and flagged items
- One-click navigation to detailed views

### ⚙️ Process Monitor
- View all running processes
- Real-time CPU and memory usage
- Detect flagged (unwanted) processes
- Search and filter functionality
- Export to CSV

### 📦 Software Monitor
- View all installed software
- Detect flagged (unwanted) software
- Search by name or publisher
- Export to CSV

### 🔧 Settings
- Manage flagged programs list
- Manage flagged software list
- Add/remove items easily

## Installation

1. Navigate to the `complete_model` folder:
   ```bash
   cd complete_model
   ```

2. Create a virtual environment (recommended):
   ```bash
   python -m venv venv
   venv\Scripts\activate
   ```

3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```

4. Run the application:
   ```bash
   python main.py
   ```

## Project Structure

```
complete_model/
├── main.py                 # Application entry point
├── requirements.txt        # Python dependencies
├── README.md              # This file
├── config/
│   ├── flagged_programs.json   # Flagged process names
│   └── flagged_software.json   # Flagged software names
├── core/
│   ├── __init__.py
│   ├── process_monitor.py  # Process monitoring logic
│   ├── software_monitor.py # Software monitoring logic
│   └── exporter.py         # CSV export functionality
└── ui/
    ├── __init__.py
    ├── app.py              # Main application window
    ├── theme.py            # Color and font configuration
    ├── components.py       # Reusable UI components
    ├── dashboard.py        # Dashboard view
    ├── processes_view.py   # Processes view
    ├── software_view.py    # Software view
    └── settings_view.py    # Settings view
```

## Usage

### Viewing Processes
1. Click "Processes" in the sidebar
2. Use the search bar to find specific processes
3. Toggle "Show Flagged Only" to see only flagged items
4. Click "Export to CSV" to save the list

### Viewing Software
1. Click "Software" in the sidebar
2. Use the search bar to find specific software
3. Toggle "Show Flagged Only" to see only flagged items
4. Click "Export to CSV" to save the list

### Managing Flagged Items
1. Click "Settings" in the sidebar
2. Add new items using the text fields
3. Remove items by clicking the trash icon

## Export Format

Exported CSV files can be opened in:
- Microsoft Excel
- Google Sheets
- LibreOffice Calc
- Any spreadsheet application

## Requirements

- Windows 10/11
- Python 3.8 or higher
- Required packages (see requirements.txt)

## License

MIT License - Feel free to modify and distribute.
