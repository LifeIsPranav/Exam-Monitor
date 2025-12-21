import winreg
import json
from datetime import datetime
from pathlib import Path


class SoftwareMonitor:
    def __init__(self, config_file="flagged_software.json"):
        """Initialize the software monitor with optional configuration file."""
        self.config_file = config_file
        self.flagged_software = self.load_flagged_software()
    
    def load_flagged_software(self):
        """Load flagged software from configuration file."""
        config_path = Path(self.config_file)
        if config_path.exists():
            with open(config_path, 'r') as f:
                return json.load(f)
        return []
    
    def save_flagged_software(self, software_list):
        """Save flagged software to configuration file."""
        with open(self.config_file, 'w') as f:
            json.dump(software_list, f, indent=4)
        self.flagged_software = software_list
    
    def get_installed_software(self):
        """Get all installed software from Windows Registry."""
        software_list = []
        
        # Registry paths to check for installed software
        registry_paths = [
            # 64-bit software
            (winreg.HKEY_LOCAL_MACHINE, r"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall"),
            # 32-bit software on 64-bit Windows
            (winreg.HKEY_LOCAL_MACHINE, r"SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall"),
            # Current user software
            (winreg.HKEY_CURRENT_USER, r"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall"),
        ]
        
        seen_names = set()  # To avoid duplicates
        
        for hkey, path in registry_paths:
            try:
                registry_key = winreg.OpenKey(hkey, path)
                
                for i in range(winreg.QueryInfoKey(registry_key)[0]):
                    try:
                        subkey_name = winreg.EnumKey(registry_key, i)
                        subkey = winreg.OpenKey(registry_key, subkey_name)
                        
                        try:
                            name = winreg.QueryValueEx(subkey, "DisplayName")[0]
                            
                            # Skip if already seen (avoid duplicates)
                            if name.lower() in seen_names:
                                continue
                            seen_names.add(name.lower())
                            
                            # Get additional info
                            version = self._get_registry_value(subkey, "DisplayVersion")
                            publisher = self._get_registry_value(subkey, "Publisher")
                            install_location = self._get_registry_value(subkey, "InstallLocation")
                            install_date = self._get_registry_value(subkey, "InstallDate")
                            uninstall_string = self._get_registry_value(subkey, "UninstallString")
                            
                            software_list.append({
                                'name': name,
                                'version': version,
                                'publisher': publisher,
                                'install_location': install_location,
                                'install_date': install_date,
                                'uninstall_string': uninstall_string
                            })
                        except (WindowsError, FileNotFoundError):
                            pass
                        finally:
                            winreg.CloseKey(subkey)
                    except (WindowsError, FileNotFoundError):
                        pass
                
                winreg.CloseKey(registry_key)
            except (WindowsError, FileNotFoundError):
                pass
        
        # Sort by name
        software_list.sort(key=lambda x: x['name'].lower())
        return software_list
    
    def _get_registry_value(self, key, value_name):
        """Safely get a registry value, returning empty string if not found."""
        try:
            return winreg.QueryValueEx(key, value_name)[0]
        except (WindowsError, FileNotFoundError):
            return ""
    
    def detect_flagged_software(self, software_list=None):
        """Detect if any flagged software is installed."""
        installed_software = software_list if software_list is not None else self.get_installed_software()
        detected = []
        
        for software in installed_software:
            software_name_lower = software['name'].lower() if software['name'] else ""
            publisher_lower = software['publisher'].lower() if software['publisher'] else ""
            
            for flagged in self.flagged_software:
                flagged_lower = flagged.lower()
                
                # Check if flagged term is in software name or publisher
                if flagged_lower in software_name_lower or flagged_lower in publisher_lower:
                    detected.append(software)
                    break
        
        return detected
    
    def display_all_software(self):
        """Display all installed software in a formatted way."""
        software_list = self.get_installed_software()
        
        print(f"\n{'='*120}")
        print(f"Installed Software - {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
        print(f"{'='*120}")
        print(f"{'Name':<50} {'Version':<20} {'Publisher':<40}")
        print(f"{'-'*120}")
        
        for software in software_list:
            name = software['name'][:49] if software['name'] else "N/A"
            version = software['version'][:19] if software['version'] else "N/A"
            publisher = software['publisher'][:39] if software['publisher'] else "N/A"
            print(f"{name:<50} {version:<20} {publisher:<40}")
        
        print(f"{'-'*120}")
        print(f"Total installed software: {len(software_list)}")
        print(f"{'='*120}\n")
    
    def display_flagged_software(self):
        """Display detected flagged software."""
        detected = self.detect_flagged_software()
        
        print(f"\n{'='*120}")
        print(f"⚠️  FLAGGED SOFTWARE DETECTED - {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
        print(f"{'='*120}")
        
        if not detected:
            print("✓ No flagged software detected.")
        else:
            print(f"{'Name':<50} {'Version':<20} {'Publisher':<40}")
            print(f"{'-'*120}")
            for software in detected:
                name = software['name'][:49] if software['name'] else "N/A"
                version = software['version'][:19] if software['version'] else "N/A"
                publisher = software['publisher'][:39] if software['publisher'] else "N/A"
                print(f"{name:<50} {version:<20} {publisher:<40}")
            print(f"{'-'*120}")
            print(f"⚠️  Total flagged software: {len(detected)}")
        
        print(f"{'='*120}\n")
    
    def search_software(self, search_term):
        """Search for software matching a search term."""
        software_list = self.get_installed_software()
        matches = []
        
        search_lower = search_term.lower()
        for software in software_list:
            software_name_lower = software['name'].lower() if software['name'] else ""
            publisher_lower = software['publisher'].lower() if software['publisher'] else ""
            
            if search_lower in software_name_lower or search_lower in publisher_lower:
                matches.append(software)
        
        return matches
    
    def display_search_results(self, search_term):
        """Display software matching a search term."""
        matches = self.search_software(search_term)
        
        print(f"\n{'='*120}")
        print(f"Search Results for '{search_term}' - {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
        print(f"{'='*120}")
        
        if not matches:
            print(f"✗ No software found matching '{search_term}'")
        else:
            print(f"{'Name':<50} {'Version':<20} {'Publisher':<40}")
            print(f"{'-'*120}")
            for software in matches:
                name = software['name'][:49] if software['name'] else "N/A"
                version = software['version'][:19] if software['version'] else "N/A"
                publisher = software['publisher'][:39] if software['publisher'] else "N/A"
                print(f"{name:<50} {version:<20} {publisher:<40}")
            print(f"{'-'*120}")
            print(f"Found {len(matches)} software match(es)")
            
            # Show suggestion to add to flagged list
            if len(matches) <= 5:
                print(f"\n💡 TIP: To flag these, consider adding these terms to your flagged list:")
                for software in matches:
                    print(f'   "{software["name"]}",')
        
        print(f"{'='*120}\n")
    
    def display_software_details(self, software):
        """Display detailed information about a software."""
        print(f"\n{'='*80}")
        print(f"Software Details")
        print(f"{'='*80}")
        print(f"Name:             {software['name'] or 'N/A'}")
        print(f"Version:          {software['version'] or 'N/A'}")
        print(f"Publisher:        {software['publisher'] or 'N/A'}")
        print(f"Install Location: {software['install_location'] or 'N/A'}")
        print(f"Install Date:     {software['install_date'] or 'N/A'}")
        print(f"Uninstall String: {software['uninstall_string'] or 'N/A'}")
        print(f"{'='*80}\n")


def main():
    """Main function with interactive menu."""
    monitor = SoftwareMonitor()
    
    while True:
        print("\n" + "="*60)
        print("Software Monitor - Main Menu")
        print("="*60)
        print("1. Show all installed software")
        print("2. Detect flagged software")
        print("3. View current flagged software list")
        print("4. Add software to flagged list")
        print("5. Remove software from flagged list")
        print("6. Search for specific software")
        print("7. Exit")
        print("="*60)
        
        choice = input("\nEnter your choice (1-7): ").strip()
        
        if choice == '1':
            monitor.display_all_software()
        
        elif choice == '2':
            monitor.display_flagged_software()
        
        elif choice == '3':
            print("\n" + "="*60)
            print("Current Flagged Software:")
            print("="*60)
            if monitor.flagged_software:
                for i, software in enumerate(monitor.flagged_software, 1):
                    print(f"{i}. {software}")
            else:
                print("No software flagged yet.")
            print("="*60)
        
        elif choice == '4':
            software_name = input("\nEnter software name to flag (e.g., 'discord', 'teamviewer'): ").strip()
            if software_name:
                if software_name not in monitor.flagged_software:
                    monitor.flagged_software.append(software_name)
                    monitor.save_flagged_software(monitor.flagged_software)
                    print(f"✓ '{software_name}' added to flagged list.")
                else:
                    print(f"'{software_name}' is already in the flagged list.")
        
        elif choice == '5':
            if not monitor.flagged_software:
                print("\nNo software to remove.")
            else:
                print("\nCurrent flagged software:")
                for i, software in enumerate(monitor.flagged_software, 1):
                    print(f"{i}. {software}")
                try:
                    idx = int(input("\nEnter number to remove (0 to cancel): ")) - 1
                    if 0 <= idx < len(monitor.flagged_software):
                        removed = monitor.flagged_software.pop(idx)
                        monitor.save_flagged_software(monitor.flagged_software)
                        print(f"✓ '{removed}' removed from flagged list.")
                except (ValueError, IndexError):
                    print("Invalid selection.")
        
        elif choice == '6':
            search_term = input("\nEnter software name to search (e.g., 'chrome', 'microsoft'): ").strip()
            if search_term:
                monitor.display_search_results(search_term)
        
        elif choice == '7':
            print("\nExiting Software Monitor. Goodbye!")
            break
        
        else:
            print("\n⚠️  Invalid choice. Please select 1-7.")


if __name__ == "__main__":
    main()
