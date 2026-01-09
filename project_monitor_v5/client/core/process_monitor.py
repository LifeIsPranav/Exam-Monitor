"""
Process Monitor
Detects running processes and checks against flagged list.
"""

import psutil


class ProcessMonitor:
    """Monitor running processes and detect flagged ones."""
    
    def __init__(self, flagged_programs=None):
        self.flagged_programs = [p.lower() for p in (flagged_programs or [])]
    
    def update_flagged_list(self, programs):
        """Update the flagged programs list."""
        self.flagged_programs = [p.lower() for p in programs]
    
    def get_all_processes(self):
        """Get all running processes with flagged status."""
        processes = []
        
        for proc in psutil.process_iter(['pid', 'name', 'status', 'exe']):
            try:
                info = proc.info
                proc_data = {
                    'pid': info['pid'],
                    'name': info['name'] or 'Unknown',
                    'status': info['status'] or 'unknown',
                    'exe': info['exe'] or '',
                    'flagged': self._is_flagged(info['name'] or '', info['exe'] or '')
                }
                processes.append(proc_data)
            except (psutil.NoSuchProcess, psutil.AccessDenied, psutil.ZombieProcess):
                continue
        
        return processes
    
    def _is_flagged(self, name, exe):
        """Check if a process is flagged."""
        proc_name_lower = name.lower() if name else ""
        proc_exe_lower = exe.lower() if exe else ""
        
        for flagged_prog in self.flagged_programs:
            flagged_lower = flagged_prog.lower()
            
            # If flagged program ends with .exe, do exact matching
            if flagged_lower.endswith('.exe'):
                is_exact_name = (flagged_lower == proc_name_lower)
                is_exe_in_path = (proc_exe_lower.endswith('\\' + flagged_lower) or 
                                proc_exe_lower.endswith('/' + flagged_lower))
                
                if is_exact_name or is_exe_in_path:
                    return True
            else:
                # Substring match for non-.exe entries
                if flagged_lower in proc_name_lower or flagged_lower in proc_exe_lower:
                    return True
        
        return False
    
    def get_flagged_processes(self):
        """Get only the processes that match flagged programs."""
        all_processes = self.get_all_processes()
        return [proc for proc in all_processes if proc.get('flagged', False)]
    
    def get_flagged_count(self):
        """Get count of flagged processes."""
        return len(self.get_flagged_processes())
