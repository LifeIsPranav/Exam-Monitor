"""
Software Monitor Module
Monitors installed software and detects flagged applications.
"""

import winreg
import json
from datetime import datetime
from pathlib import Path


class SoftwareMonitor:
    def __init__(self, config_file=None):
        """Initialize the software monitor with optional configuration file."""
        if config_file is None:
            config_file = Path(__file__).parent.parent / "config" / "flagged_software.json"
        self.config_file = Path(config_file)
        self.flagged_software = self.load_flagged_software()
    
    def load_flagged_software(self):
        """Load flagged software from configuration file."""
        if self.config_file.exists():
            with open(self.config_file, 'r') as f:
                return json.load(f)
        return []
    
    def save_flagged_software(self, software_list):
        """Save flagged software to configuration file."""
        with open(self.config_file, 'w') as f:
            json.dump(software_list, f, indent=4)
        self.flagged_software = software_list
    
    def add_flagged_software(self, software_name):
        """Add software to the flagged list."""
        if software_name and software_name not in self.flagged_software:
            self.flagged_software.append(software_name)
            self.save_flagged_software(self.flagged_software)
            return True
        return False
    
    def remove_flagged_software(self, software_name):
        """Remove software from the flagged list."""
        if software_name in self.flagged_software:
            self.flagged_software.remove(software_name)
            self.save_flagged_software(self.flagged_software)
            return True
        return False
    
    def get_installed_software(self):
        """Get all installed software from Windows Registry."""
        software_list = []
        
        registry_paths = [
            (winreg.HKEY_LOCAL_MACHINE, r"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall"),
            (winreg.HKEY_LOCAL_MACHINE, r"SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall"),
            (winreg.HKEY_CURRENT_USER, r"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall"),
        ]
        
        seen_names = set()
        
        for hkey, path in registry_paths:
            try:
                registry_key = winreg.OpenKey(hkey, path)
                
                for i in range(winreg.QueryInfoKey(registry_key)[0]):
                    try:
                        subkey_name = winreg.EnumKey(registry_key, i)
                        subkey = winreg.OpenKey(registry_key, subkey_name)
                        
                        try:
                            name = winreg.QueryValueEx(subkey, "DisplayName")[0]
                            
                            if name.lower() in seen_names:
                                continue
                            seen_names.add(name.lower())
                            
                            version = self._get_registry_value(subkey, "DisplayVersion")
                            publisher = self._get_registry_value(subkey, "Publisher")
                            install_location = self._get_registry_value(subkey, "InstallLocation")
                            install_date = self._get_registry_value(subkey, "InstallDate")
                            
                            software_list.append({
                                'name': name,
                                'version': version,
                                'publisher': publisher,
                                'install_location': install_location,
                                'install_date': install_date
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
        
        return sorted(software_list, key=lambda x: x['name'].lower())
    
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
                
                if flagged_lower in software_name_lower or flagged_lower in publisher_lower:
                    detected.append(software)
                    break
        
        return detected
    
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
    
    def get_software_count(self):
        """Get the count of all software and flagged software."""
        all_software = self.get_installed_software()
        flagged = self.detect_flagged_software(all_software)
        return len(all_software), len(flagged)
