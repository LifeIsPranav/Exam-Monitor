"""
Process Monitor Module
Monitors running processes and detects flagged programs.
"""

import psutil
import json
from datetime import datetime
from pathlib import Path


class ProcessMonitor:
    def __init__(self, config_file=None):
        """Initialize the process monitor with optional configuration file."""
        if config_file is None:
            config_file = Path(__file__).parent.parent / "config" / "flagged_programs.json"
        self.config_file = Path(config_file)
        self.flagged_programs = self.load_flagged_programs()
    
    def load_flagged_programs(self):
        """Load flagged programs from configuration file."""
        if self.config_file.exists():
            with open(self.config_file, 'r') as f:
                return json.load(f)
        return []
    
    def save_flagged_programs(self, programs):
        """Save flagged programs to configuration file."""
        with open(self.config_file, 'w') as f:
            json.dump(programs, f, indent=4)
        self.flagged_programs = programs
    
    def add_flagged_program(self, program_name):
        """Add a program to the flagged list."""
        if program_name and program_name not in self.flagged_programs:
            self.flagged_programs.append(program_name)
            self.save_flagged_programs(self.flagged_programs)
            return True
        return False
    
    def remove_flagged_program(self, program_name):
        """Remove a program from the flagged list."""
        if program_name in self.flagged_programs:
            self.flagged_programs.remove(program_name)
            self.save_flagged_programs(self.flagged_programs)
            return True
        return False
    
    def get_all_processes(self):
        """Get all running processes with their details."""
        processes = []
        for proc in psutil.process_iter(['pid', 'name', 'exe', 'status']):
            try:
                pinfo = proc.info
                processes.append({
                    'pid': pinfo['pid'],
                    'name': pinfo['name'] or "Unknown",
                    'exe': pinfo['exe'] or "",
                    'status': pinfo['status'] or "Unknown"
                })
            except (psutil.NoSuchProcess, psutil.AccessDenied, psutil.ZombieProcess):
                pass
        return sorted(processes, key=lambda x: x['name'].lower())
    
    def detect_flagged_processes(self, processes=None):
        """Detect if any flagged programs are currently running."""
        running_processes = processes if processes is not None else self.get_all_processes()
        detected = []
        
        for proc in running_processes:
            proc_name_lower = proc['name'].lower() if proc['name'] else ""
            proc_exe_lower = proc['exe'].lower() if proc['exe'] else ""
            
            for flagged in self.flagged_programs:
                flagged_lower = flagged.lower()
                
                if flagged_lower.endswith('.exe'):
                    is_exact_name = (flagged_lower == proc_name_lower)
                    is_exe_in_path = (proc_exe_lower.endswith('\\' + flagged_lower) or 
                                    proc_exe_lower.endswith('/' + flagged_lower))
                    
                    if is_exact_name or is_exe_in_path:
                        detected.append(proc)
                        break
                else:
                    if flagged_lower in proc_name_lower or flagged_lower in proc_exe_lower:
                        detected.append(proc)
                        break
        
        return detected
    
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
    
    def get_process_count(self):
        """Get the count of all processes and flagged processes."""
        all_processes = self.get_all_processes()
        flagged = self.detect_flagged_processes(all_processes)
        return len(all_processes), len(flagged)
