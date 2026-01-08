"""
Configuration Manager
Handles local settings and flaglist persistence.
"""

import json
import os


class ConfigManager:
    """Manages local configuration and flaglists."""
    
    def __init__(self, config_path=None):
        if config_path is None:
            # Default config path relative to client folder
            base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
            config_path = os.path.join(base_dir, 'config', 'settings.json')
        
        self.config_path = config_path
        self.config = self._load_config()
    
    def _load_config(self):
        """Load configuration from file."""
        default_config = {
            "server_url": "http://localhost:5000",
            "local_version": 0,
            "flagged_programs": [
                "anydesk.exe",
                "teamviewer.exe",
                "rustdesk.exe",
                "ultraviewer.exe"
            ],
            "flagged_software": [
                "anydesk",
                "teamviewer",
                "rustdesk",
                "ultraviewer"
            ]
        }
        
        try:
            if os.path.exists(self.config_path):
                with open(self.config_path, 'r', encoding='utf-8') as f:
                    loaded = json.load(f)
                    # Merge with defaults
                    for key in default_config:
                        if key not in loaded:
                            loaded[key] = default_config[key]
                    return loaded
        except Exception as e:
            print(f"Error loading config: {e}")
        
        return default_config
    
    def save_config(self):
        """Save current configuration to file."""
        try:
            os.makedirs(os.path.dirname(self.config_path), exist_ok=True)
            with open(self.config_path, 'w', encoding='utf-8') as f:
                json.dump(self.config, f, indent=4)
            return True
        except Exception as e:
            print(f"Error saving config: {e}")
            return False
    
    @property
    def server_url(self):
        return self.config.get("server_url", "http://localhost:5000")
    
    @property
    def local_version(self):
        return self.config.get("local_version", 0)
    
    @local_version.setter
    def local_version(self, value):
        self.config["local_version"] = value
        self.save_config()
    
    @property
    def flagged_programs(self):
        return self.config.get("flagged_programs", [])
    
    @flagged_programs.setter
    def flagged_programs(self, value):
        self.config["flagged_programs"] = value
        self.save_config()
    
    @property
    def flagged_software(self):
        return self.config.get("flagged_software", [])
    
    @flagged_software.setter
    def flagged_software(self, value):
        self.config["flagged_software"] = value
        self.save_config()
    
    def update_from_server(self, programs, software, version):
        """Update flaglists from server response."""
        self.config["flagged_programs"] = programs
        self.config["flagged_software"] = software
        self.config["local_version"] = version
        self.save_config()
