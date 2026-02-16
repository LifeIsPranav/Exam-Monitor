"""
Virtual Machine Detection Module
Detects if the application is running inside a virtual machine.
"""

import platform
import subprocess
import os
import re
try:
    import winreg
except ImportError:
    winreg = None


class VMDetector:
    """Detects virtual machine environments using multiple methods."""
    
    # Known VM manufacturers and identifiers
    VM_SIGNATURES = [
        'vmware', 'virtualbox', 'vbox', 'qemu', 'kvm', 
        'hyper-v', 'microsoft corporation', 'xen',
        'parallels', 'virtual', 'bochs', 'bhyve'
    ]
    
    # VM-specific MAC address prefixes (first 3 bytes)
    VM_MAC_PREFIXES = [
        '00:05:69', '00:0C:29', '00:1C:14', '00:50:56',  # VMware
        '08:00:27',  # VirtualBox
        '00:15:5D',  # Hyper-V
        '00:16:3E',  # Xen
        '52:54:00',  # QEMU/KVM
    ]
    
    def __init__(self):
        self.detection_results = {}
    
    def is_virtual_machine(self, sensitivity=2):
        """
        Check if running on a virtual machine.
        
        Args:
            sensitivity: Number of positive checks required (1-5)
                        Lower = more sensitive, Higher = more strict
        
        Returns:
            bool: True if VM detected, False otherwise
        """
        checks = [
            self._check_hypervisor_flag(),
            self._check_system_manufacturer(),
            self._check_vm_processes(),
            self._check_registry_keys(),
            self._check_mac_address()
        ]
        
        positive_checks = sum(1 for check in checks if check)
        
        # Store results for debugging
        self.detection_results = {
            'hypervisor_flag': checks[0],
            'manufacturer': checks[1],
            'vm_processes': checks[2],
            'registry': checks[3],
            'mac_address': checks[4],
            'positive_count': positive_checks,
            'threshold': sensitivity
        }
        
        return positive_checks >= sensitivity
    
    def _check_hypervisor_flag(self):
        """Check for hypervisor presence flag (most reliable)."""
        if platform.system() != 'Windows':
            return False
        
        try:
            # Method 1: Check via systeminfo
            result = subprocess.run(
                ['systeminfo'],
                capture_output=True,
                text=True,
                timeout=10,
                creationflags=subprocess.CREATE_NO_WINDOW
            )
            
            output = result.stdout.lower()
            
            # Look for hypervisor-related information
            if 'hypervisor' in output or 'hyper-v' in output:
                return True
            
            # Check for specific VM indicators in systeminfo
            for signature in self.VM_SIGNATURES:
                if signature in output:
                    return True
            
        except (subprocess.TimeoutExpired, Exception):
            pass
        
        try:
            # Method 2: Check via WMI
            result = subprocess.run(
                ['wmic', 'computersystem', 'get', 'manufacturer,model'],
                capture_output=True,
                text=True,
                timeout=10,
                creationflags=subprocess.CREATE_NO_WINDOW
            )
            
            output = result.stdout.lower()
            for signature in self.VM_SIGNATURES:
                if signature in output:
                    return True
                    
        except (subprocess.TimeoutExpired, Exception):
            pass
        
        return False
    
    def _check_system_manufacturer(self):
        """Check system manufacturer and model for VM signatures."""
        if platform.system() != 'Windows':
            return False
        
        try:
            # Check BIOS manufacturer
            result = subprocess.run(
                ['wmic', 'bios', 'get', 'manufacturer'],
                capture_output=True,
                text=True,
                timeout=10,
                creationflags=subprocess.CREATE_NO_WINDOW
            )
            
            output = result.stdout.lower()
            for signature in self.VM_SIGNATURES:
                if signature in output:
                    return True
            
            # Check baseboard manufacturer
            result = subprocess.run(
                ['wmic', 'baseboard', 'get', 'manufacturer,product'],
                capture_output=True,
                text=True,
                timeout=10,
                creationflags=subprocess.CREATE_NO_WINDOW
            )
            
            output = result.stdout.lower()
            for signature in self.VM_SIGNATURES:
                if signature in output:
                    return True
                    
        except (subprocess.TimeoutExpired, Exception):
            pass
        
        return False
    
    def _check_vm_processes(self):
        """Check for VM-specific processes and services."""
        if platform.system() != 'Windows':
            return False
        
        vm_processes = [
            'vmtoolsd.exe',      # VMware Tools
            'vmwaretray.exe',    # VMware
            'vmwareuser.exe',    # VMware
            'vboxservice.exe',   # VirtualBox
            'vboxtray.exe',      # VirtualBox
            'xenservice.exe',    # Xen
            'qemu-ga.exe',       # QEMU Guest Agent
        ]
        
        try:
            result = subprocess.run(
                ['tasklist'],
                capture_output=True,
                text=True,
                timeout=10,
                creationflags=subprocess.CREATE_NO_WINDOW
            )
            
            output = result.stdout.lower()
            for process in vm_processes:
                if process.lower() in output:
                    return True
                    
        except (subprocess.TimeoutExpired, Exception):
            pass
        
        # Check services
        vm_services = [
            'vmtools', 'vmware', 'vboxservice', 'vbox',
            'xenservice', 'qemu-ga'
        ]
        
        try:
            result = subprocess.run(
                ['sc', 'query', 'type=', 'service', 'state=', 'all'],
                capture_output=True,
                text=True,
                timeout=10,
                creationflags=subprocess.CREATE_NO_WINDOW
            )
            
            output = result.stdout.lower()
            for service in vm_services:
                if service in output:
                    return True
                    
        except (subprocess.TimeoutExpired, Exception):
            pass
        
        return False
    
    def _check_registry_keys(self):
        """Check Windows registry for VM indicators."""
        if platform.system() != 'Windows' or not winreg:
            return False
        
        vm_registry_keys = [
            (winreg.HKEY_LOCAL_MACHINE, r"SYSTEM\CurrentControlSet\Services\VBoxGuest"),
            (winreg.HKEY_LOCAL_MACHINE, r"SYSTEM\CurrentControlSet\Services\VBoxMouse"),
            (winreg.HKEY_LOCAL_MACHINE, r"SYSTEM\CurrentControlSet\Services\VBoxService"),
            (winreg.HKEY_LOCAL_MACHINE, r"SYSTEM\CurrentControlSet\Services\vmtools"),
            (winreg.HKEY_LOCAL_MACHINE, r"SYSTEM\CurrentControlSet\Services\vmhgfs"),
            (winreg.HKEY_LOCAL_MACHINE, r"SYSTEM\CurrentControlSet\Services\vmmouse"),
            (winreg.HKEY_LOCAL_MACHINE, r"SOFTWARE\VMware, Inc.\VMware Tools"),
            (winreg.HKEY_LOCAL_MACHINE, r"SOFTWARE\Oracle\VirtualBox Guest Additions"),
        ]
        
        for hkey, subkey in vm_registry_keys:
            try:
                key = winreg.OpenKey(hkey, subkey, 0, winreg.KEY_READ)
                winreg.CloseKey(key)
                return True  # Key exists
            except WindowsError:
                continue  # Key doesn't exist
        
        return False
    
    def _check_mac_address(self):
        """Check MAC addresses for VM-specific prefixes."""
        try:
            result = subprocess.run(
                ['getmac', '/v', '/fo', 'list'],
                capture_output=True,
                text=True,
                timeout=10,
                creationflags=subprocess.CREATE_NO_WINDOW
            )
            
            output = result.stdout.upper()
            
            # Extract MAC addresses
            mac_pattern = r'([0-9A-F]{2}[:-]){5}([0-9A-F]{2})'
            macs = re.findall(mac_pattern, output)
            
            for mac_tuple in macs:
                # Reconstruct full MAC
                mac = ''.join(mac_tuple)
                mac_formatted = ':'.join([mac[i:i+2] for i in range(0, len(mac), 2)])
                
                # Check against VM prefixes
                mac_prefix = mac_formatted[:8].upper()
                for vm_prefix in self.VM_MAC_PREFIXES:
                    if mac_prefix == vm_prefix.upper():
                        return True
                        
        except (subprocess.TimeoutExpired, Exception):
            pass
        
        return False
    
    def get_detection_details(self):
        """Get detailed results of VM detection checks."""
        return self.detection_results


def is_running_on_vm(sensitivity=2):
    """
    Convenience function to check if running on VM.
    
    Args:
        sensitivity: Detection sensitivity (1-5, default=2)
    
    Returns:
        bool: True if VM detected
    """
    detector = VMDetector()
    return detector.is_virtual_machine(sensitivity)
