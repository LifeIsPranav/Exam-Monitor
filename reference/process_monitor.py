import psutil
import json
from datetime import datetime
from pathlib import Path

class ProcessMonitor:
    def __init__(self, config_file="flagged_programs.json"):
        """Initialize the process monitor with optional configuration file."""
        self.config_file = config_file
        self.flagged_programs = self.load_flagged_programs()
    
    def load_flagged_programs(self):
        """Load flagged programs from configuration file."""
        config_path = Path(self.config_file)
        if config_path.exists():
            with open(config_path, 'r') as f:
                return json.load(f)
        return []
    
    def save_flagged_programs(self, programs):
        """Save flagged programs to configuration file."""
        with open(self.config_file, 'w') as f:
            json.dump(programs, f, indent=4)
        self.flagged_programs = programs
    
    def get_all_processes(self):
        """Get all running processes with their details."""
        processes = []
        for proc in psutil.process_iter(['pid', 'name', 'exe', 'status', 'cpu_percent', 'memory_info']):
            try:
                pinfo = proc.info
                processes.append({
                    'pid': pinfo['pid'],
                    'name': pinfo['name'],
                    'exe': pinfo['exe'],
                    'status': pinfo['status'],
                    'cpu_percent': pinfo['cpu_percent'],
                    'memory_mb': pinfo['memory_info'].rss / 1024 / 1024 if pinfo['memory_info'] else 0
                })
            except (psutil.NoSuchProcess, psutil.AccessDenied, psutil.ZombieProcess):
                pass
        return processes
    
    def detect_flagged_processes(self, processes=None):
        """Detect if any flagged programs are currently running."""
        running_processes = processes if processes is not None else self.get_all_processes()
        detected = []
        
        for proc in running_processes:
            proc_name_lower = proc['name'].lower() if proc['name'] else ""
            proc_exe_lower = proc['exe'].lower() if proc['exe'] else ""
            
            for flagged in self.flagged_programs:
                flagged_lower = flagged.lower()
                
                # If flagged item looks like a specific executable (ends in .exe)
                if flagged_lower.endswith('.exe'):
                    # Check for exact name match or if it's the executable file in the path
                    # We check for path separator to ensure we aren't matching a substring of a filename
                    # e.g. "pservice.exe" should NOT match "AsusAppService.exe"
                    is_exact_name = (flagged_lower == proc_name_lower)
                    is_exe_in_path = (proc_exe_lower.endswith('\\' + flagged_lower) or 
                                    proc_exe_lower.endswith('/' + flagged_lower))
                    
                    if is_exact_name or is_exe_in_path:
                        detected.append(proc)
                        break
                # Otherwise use loose substring matching (e.g. "discord" matches "DiscordPTB.exe")
                else:
                    if flagged_lower in proc_name_lower or flagged_lower in proc_exe_lower:
                        detected.append(proc)
                        break
        
        return detected
    
    def display_all_processes(self):
        """Display all running processes in a formatted way."""
        processes = self.get_all_processes()
        processes.sort(key=lambda x: x['name'].lower() if x['name'] else "")
        
        print(f"\n{'='*100}")
        print(f"Running Processes - {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
        print(f"{'='*100}")
        print(f"{'PID':<8} {'Name':<30} {'Status':<12} {'CPU %':<8} {'Memory (MB)':<12}")
        print(f"{'-'*100}")
        
        for proc in processes:
            print(f"{proc['pid']:<8} {proc['name'][:29]:<30} {proc['status']:<12} "
                  f"{proc['cpu_percent']:<8.1f} {proc['memory_mb']:<12.1f}")
        
        print(f"{'-'*100}")
        print(f"Total processes: {len(processes)}")
        print(f"{'='*100}\n")
    
    def display_flagged_processes(self):
        """Display detected flagged processes."""
        detected = self.detect_flagged_processes()
        
        print(f"\n{'='*100}")
        print(f"⚠️  FLAGGED PROCESSES DETECTED - {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
        print(f"{'='*100}")
        
        if not detected:
            print("✓ No flagged processes detected.")
        else:
            print(f"{'PID':<8} {'Name':<30} {'Status':<12} {'Executable Path'}")
            print(f"{'-'*100}")
            for proc in detected:
                print(f"{proc['pid']:<8} {proc['name'][:29]:<30} {proc['status']:<12} {proc['exe']}")
            print(f"{'-'*100}")
            print(f"⚠️  Total flagged processes: {len(detected)}")
        
        print(f"{'='*100}\n")
    
    def search_processes(self, search_term):
        """Search for processes matching a search term."""
        processes = self.get_all_processes()
        matches = []
        
        search_lower = search_term.lower()
        for proc in processes:
            proc_name_lower = proc['name'].lower() if proc['name'] else ""
            proc_exe_lower = proc['exe'].lower() if proc['exe'] else ""
            
            if search_lower in proc_name_lower or search_lower in proc_exe_lower:
                matches.append(proc)
        
        return matches
    
    def display_search_results(self, search_term):
        """Display processes matching a search term."""
        matches = self.search_processes(search_term)
        
        print(f"\n{'='*100}")
        print(f"Search Results for '{search_term}' - {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
        print(f"{'='*100}")
        
        if not matches:
            print(f"✗ No processes found matching '{search_term}'")
        else:
            print(f"{'PID':<8} {'Name':<30} {'Status':<12} {'Executable Path'}")
            print(f"{'-'*100}")
            for proc in matches:
                print(f"{proc['pid']:<8} {proc['name'][:29]:<30} {proc['status']:<12} {proc['exe']}")
            print(f"{'-'*100}")
            print(f"Found {len(matches)} process(es)")
            
            # Show unique process names
            unique_names = set(proc['name'] for proc in matches if proc['name'])
            if len(unique_names) > 1:
                print(f"\n💡 TIP: This program uses multiple processes:")
                for name in sorted(unique_names):
                    print(f"   - {name}")
                print(f"\n   Consider adding these to your flagged list:")
                for name in sorted(unique_names):
                    print(f'   "{name}",')
        
        print(f"{'='*100}\n")


def main():
    """Main function with interactive menu."""
    monitor = ProcessMonitor()
    
    while True:
        print("\n" + "="*60)
        print("Process Monitor - Main Menu")
        print("="*60)
        print("1. Show all running processes")
        print("2. Detect flagged processes")
        print("3. View current flagged programs list")
        print("4. Add program to flagged list")
        print("5. Remove program from flagged list")
        print("6. Search for a specific process")
        print("7. Exit")
        print("="*60)
        
        choice = input("\nEnter your choice (1-7): ").strip()
        
        if choice == '1':
            monitor.display_all_processes()
        
        elif choice == '2':
            monitor.display_flagged_processes()
        
        elif choice == '3':
            print("\n" + "="*60)
            print("Current Flagged Programs:")
            print("="*60)
            if monitor.flagged_programs:
                for i, prog in enumerate(monitor.flagged_programs, 1):
                    print(f"{i}. {prog}")
            else:
                print("No programs flagged yet.")
            print("="*60)
        
        elif choice == '4':
            prog_name = input("\nEnter program name to flag (e.g., 'chrome.exe', 'discord'): ").strip()
            if prog_name:
                if prog_name not in monitor.flagged_programs:
                    monitor.flagged_programs.append(prog_name)
                    monitor.save_flagged_programs(monitor.flagged_programs)
                    print(f"✓ '{prog_name}' added to flagged list.")
                else:
                    print(f"'{prog_name}' is already in the flagged list.")
        
        elif choice == '5':
            if not monitor.flagged_programs:
                print("\nNo programs to remove.")
            else:
                print("\nCurrent flagged programs:")
                for i, prog in enumerate(monitor.flagged_programs, 1):
                    print(f"{i}. {prog}")
                try:
                    idx = int(input("\nEnter number to remove (0 to cancel): ")) - 1
                    if 0 <= idx < len(monitor.flagged_programs):
                        removed = monitor.flagged_programs.pop(idx)
                        monitor.save_flagged_programs(monitor.flagged_programs)
                        print(f"✓ '{removed}' removed from flagged list.")
                except (ValueError, IndexError):
                    print("Invalid selection.")
        
        elif choice == '6':
            search_term = input("\nEnter process name to search (e.g., 'parsec', 'discord'): ").strip()
            if search_term:
                monitor.display_search_results(search_term)
        
        elif choice == '7':
            print("\nExiting Process Monitor. Goodbye!")
            break
        
        else:
            print("\n⚠️  Invalid choice. Please select 1-7.")


if __name__ == "__main__":
    main()
