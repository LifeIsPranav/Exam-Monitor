"""
Software Monitor
Detects installed software and checks against flagged list.
"""

import winreg


class SoftwareMonitor:
    """Monitor installed software and detect flagged ones."""
    
    # Registry paths for installed software
    REGISTRY_PATHS = [
        (winreg.HKEY_LOCAL_MACHINE, r"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall"),
        (winreg.HKEY_LOCAL_MACHINE, r"SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall"),
        (winreg.HKEY_CURRENT_USER, r"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall"),
    ]
    
    def __init__(self, flagged_software=None):
        self.flagged_software = [s.lower() for s in (flagged_software or [])]
    
    def update_flagged_list(self, software):
        """Update the flagged software list."""
        self.flagged_software = [s.lower() for s in software]
    
    def get_installed_software(self):
        """Get all installed software from Windows Registry with flagged status."""
        software_list = []
        seen_names = set()
        
        for hkey, path in self.REGISTRY_PATHS:
            try:
                with winreg.OpenKey(hkey, path) as key:
                    for i in range(winreg.QueryInfoKey(key)[0]):
                        try:
                            subkey_name = winreg.EnumKey(key, i)
                            with winreg.OpenKey(key, subkey_name) as subkey:
                                try:
                                    name = winreg.QueryValueEx(subkey, "DisplayName")[0]
                                    
                                    # Skip duplicates and system components
                                    if not name or name in seen_names:
                                        continue
                                    if name.startswith("KB") or "Update" in name:
                                        continue
                                    
                                    seen_names.add(name)
                                    
                                    # Get optional fields
                                    version = self._get_registry_value(subkey, "DisplayVersion")
                                    publisher = self._get_registry_value(subkey, "Publisher")
                                    install_date = self._get_registry_value(subkey, "InstallDate")
                                    
                                    software_list.append({
                                        'name': name,
                                        'version': version,
                                        'publisher': publisher,
                                        'install_date': install_date,
                                        'flagged': self._is_flagged(name, publisher)
                                    })
                                except WindowsError:
                                    continue
                        except WindowsError:
                            continue
            except WindowsError:
                continue
        
        # Sort by name
        software_list.sort(key=lambda x: x['name'].lower())
        return software_list
    
    def _get_registry_value(self, key, value_name):
        """Safely get a registry value."""
        try:
            return winreg.QueryValueEx(key, value_name)[0]
        except WindowsError:
            return ""
    
    def _is_flagged(self, name, publisher):
        """Check if software is flagged."""
        software_name_lower = name.lower() if name else ""
        publisher_lower = publisher.lower() if publisher else ""
        
        for flagged_soft in self.flagged_software:
            flagged_lower = flagged_soft.lower()
            
            # Check if software name or publisher contains flagged keyword
            if flagged_lower in software_name_lower or flagged_lower in publisher_lower:
                return True
        
        return False
    
    def get_flagged_software(self):
        """Get only the installed software that matches flagged list."""
        all_software = self.get_installed_software()
        return [soft for soft in all_software if soft.get('flagged', False)]
    
    def get_flagged_count(self):
        """Get count of flagged software."""
        return len(self.get_flagged_software())
