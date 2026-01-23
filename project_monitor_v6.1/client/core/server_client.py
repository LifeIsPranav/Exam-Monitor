"""
Server Client
Handles communication with the backend server.
"""

import requests
import socket
import json
import os
import sys
import subprocess
import platform
import re
import hashlib
import uuid
from pathlib import Path
from datetime import datetime


class ServerClient:
    """Client for communicating with the exam monitor server."""
    
    def __init__(self, base_url="http://localhost:5000"):
        self.base_url = base_url.rstrip('/')
        self.timeout = 10  # seconds
        self.is_online = False
        self.last_error = None
        self.build_hash = self._load_build_hash()
    
    def _load_build_hash(self):
        """Load the build hash from build_info.json."""
        try:
            # Handle PyInstaller bundled app
            if getattr(sys, 'frozen', False):
                # Running as compiled executable
                base_path = Path(sys._MEIPASS)
            else:
                # Running as script
                base_path = Path(__file__).parent.parent
            
            config_path = base_path / 'config' / 'build_info.json'
            
            if config_path.exists():
                with open(config_path, 'r') as f:
                    build_info = json.load(f)
                    return build_info.get('build_hash', 'DEVELOPMENT')
        except Exception as e:
            print(f"Error loading build hash: {e}")
        return 'DEVELOPMENT'
    
    def get_local_ip(self):
        """Get the local IP address of this machine."""
        try:
            # Create a socket connection to get the local IP
            # This doesn't actually connect, just determines the local IP
            s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
            s.settimeout(0)
            try:
                # Connect to a remote address (doesn't need to be reachable)
                s.connect(('10.254.254.254', 1))
                ip_address = s.getsockname()[0]
            except Exception:
                ip_address = '127.0.0.1'
            finally:
                s.close()
            return ip_address
        except Exception:
            return 'Unknown'
    
    def get_default_gateway(self):
        """Get the default gateway IP address."""
        try:
            if platform.system() == 'Windows':
                # Use route print on Windows
                result = subprocess.run(
                    ['route', 'print', '0.0.0.0'],
                    capture_output=True,
                    text=True,
                    timeout=10,
                    creationflags=subprocess.CREATE_NO_WINDOW if hasattr(subprocess, 'CREATE_NO_WINDOW') else 0
                )
                # Parse gateway from output
                for line in result.stdout.split('\n'):
                    if '0.0.0.0' in line:
                        parts = line.split()
                        for part in parts:
                            # Look for IP address pattern
                            if re.match(r'^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$', part):
                                if part != '0.0.0.0':
                                    return part
            else:
                # macOS/Linux
                result = subprocess.run(
                    ['netstat', '-nr'],
                    capture_output=True,
                    text=True,
                    timeout=10
                )
                for line in result.stdout.split('\n'):
                    if line.startswith('default') or line.startswith('0.0.0.0'):
                        parts = line.split()
                        if len(parts) >= 2:
                            return parts[1]
        except Exception as e:
            print(f"Error getting default gateway: {e}")
        return None
    
    def get_mac_address(self):
        """Get the MAC address of the active network interface."""
        try:
            # Get MAC address using uuid
            mac = ':'.join(['{:02X}'.format((uuid.getnode() >> elements) & 0xff)
                          for elements in range(0, 48, 8)][::-1])
            return mac
        except Exception as e:
            print(f"Error getting MAC address: {e}")
        return None
    
    def generate_device_fingerprint(self):
        """Generate a unique device fingerprint."""
        try:
            fingerprint_data = []
            
            # Add MAC address
            mac = self.get_mac_address()
            if mac:
                fingerprint_data.append(mac)
            
            # Add hostname
            fingerprint_data.append(socket.gethostname())
            
            # Add platform info
            fingerprint_data.append(platform.system())
            fingerprint_data.append(platform.machine())
            
            # Add processor info
            fingerprint_data.append(platform.processor())
            
            # Create hash
            fingerprint_string = '|'.join(fingerprint_data)
            return hashlib.sha256(fingerprint_string.encode()).hexdigest()[:32]
        except Exception as e:
            print(f"Error generating device fingerprint: {e}")
        return None
    
    def get_wifi_info_windows(self):
        """Get WiFi information on Windows using netsh."""
        wifi_info = {
            'ssid': None,
            'bssid': None,
            'signal_dbm': None,
            'interface': None,
            'band': None,
            'channel': None,
            'frequency': None
        }
        
        try:
            # Get WiFi interface info
            result = subprocess.run(
                ['netsh', 'wlan', 'show', 'interfaces'],
                capture_output=True,
                text=True,
                timeout=10,
                creationflags=subprocess.CREATE_NO_WINDOW if hasattr(subprocess, 'CREATE_NO_WINDOW') else 0
            )
            
            if result.returncode == 0:
                output = result.stdout
                
                # Parse SSID
                ssid_match = re.search(r'^\s*SSID\s*:\s*(.+)$', output, re.MULTILINE)
                if ssid_match:
                    wifi_info['ssid'] = ssid_match.group(1).strip()
                
                # Parse BSSID (Windows shows "AP BSSID" with colons: 2c:c1:f4:da:71:29)
                bssid_match = re.search(r'^\s*(?:AP\s+)?BSSID\s*:\s*([0-9a-fA-F]{2}[:\-][0-9a-fA-F]{2}[:\-][0-9a-fA-F]{2}[:\-][0-9a-fA-F]{2}[:\-][0-9a-fA-F]{2}[:\-][0-9a-fA-F]{2})', output, re.MULTILINE)
                if bssid_match:
                    # Convert hyphens to colons and uppercase
                    wifi_info['bssid'] = bssid_match.group(1).strip().upper().replace('-', ':')
                
                # Parse Signal (percentage)
                signal_match = re.search(r'^\s*Signal\s*:\s*(\d+)%', output, re.MULTILINE)
                if signal_match:
                    signal_percent = int(signal_match.group(1))
                    # Convert percentage to approximate dBm
                    # 100% ≈ -30 dBm, 0% ≈ -100 dBm
                    wifi_info['signal_dbm'] = int(-100 + (signal_percent * 0.7))
                
                # Parse Interface name
                name_match = re.search(r'^\s*Name\s*:\s*(.+)$', output, re.MULTILINE)
                if name_match:
                    wifi_info['interface'] = name_match.group(1).strip()
                
                # Parse Channel
                channel_match = re.search(r'^\s*Channel\s*:\s*(\d+)', output, re.MULTILINE)
                if channel_match:
                    channel = int(channel_match.group(1))
                    wifi_info['channel'] = channel
                    
                    # Determine band from channel
                    if channel <= 14:
                        wifi_info['band'] = '2.4 GHz'
                        # Calculate frequency for 2.4 GHz
                        if channel == 14:
                            wifi_info['frequency'] = 2484
                        else:
                            wifi_info['frequency'] = 2407 + (channel * 5)
                    else:
                        wifi_info['band'] = '5 GHz'
                        # Calculate frequency for 5 GHz (simplified)
                        if channel >= 36 and channel <= 64:
                            wifi_info['frequency'] = 5000 + (channel * 5)
                        elif channel >= 100 and channel <= 144:
                            wifi_info['frequency'] = 5000 + (channel * 5)
                        elif channel >= 149 and channel <= 165:
                            wifi_info['frequency'] = 5000 + (channel * 5)
                
                # Parse Radio type for band confirmation
                radio_match = re.search(r'^\s*Radio type\s*:\s*(.+)$', output, re.MULTILINE)
                if radio_match:
                    radio_type = radio_match.group(1).strip().lower()
                    if '802.11a' in radio_type or '802.11ac' in radio_type or '802.11ax' in radio_type:
                        if wifi_info['channel'] and wifi_info['channel'] > 14:
                            wifi_info['band'] = '5 GHz'
                    elif '802.11b' in radio_type or '802.11g' in radio_type:
                        wifi_info['band'] = '2.4 GHz'
                        
        except subprocess.TimeoutExpired:
            print("Timeout getting WiFi info")
        except Exception as e:
            print(f"Error getting WiFi info on Windows: {e}")
        
        return wifi_info
    
    def get_wifi_info_macos(self):
        """Get WiFi information on macOS."""
        wifi_info = {
            'ssid': None,
            'bssid': None,
            'signal_dbm': None,
            'interface': None,
            'band': None,
            'channel': None,
            'frequency': None
        }
        
        try:
            # Try using airport command
            airport_path = '/System/Library/PrivateFrameworks/Apple80211.framework/Versions/Current/Resources/airport'
            
            if os.path.exists(airport_path):
                result = subprocess.run(
                    [airport_path, '-I'],
                    capture_output=True,
                    text=True,
                    timeout=10
                )
                
                if result.returncode == 0:
                    output = result.stdout
                    
                    # Parse SSID
                    ssid_match = re.search(r'^\s*SSID:\s*(.+)$', output, re.MULTILINE)
                    if ssid_match:
                        wifi_info['ssid'] = ssid_match.group(1).strip()
                    
                    # Parse BSSID
                    bssid_match = re.search(r'^\s*BSSID:\s*([0-9a-fA-F:]+)', output, re.MULTILINE)
                    if bssid_match:
                        wifi_info['bssid'] = bssid_match.group(1).strip().upper()
                    
                    # Parse Signal (agrCtlRSSI is in dBm)
                    signal_match = re.search(r'^\s*agrCtlRSSI:\s*(-?\d+)', output, re.MULTILINE)
                    if signal_match:
                        wifi_info['signal_dbm'] = int(signal_match.group(1))
                    
                    # Parse Channel
                    channel_match = re.search(r'^\s*channel:\s*(\d+)', output, re.MULTILINE)
                    if channel_match:
                        channel = int(channel_match.group(1))
                        wifi_info['channel'] = channel
                        
                        # Determine band and frequency from channel
                        if channel <= 14:
                            wifi_info['band'] = '2.4 GHz'
                            if channel == 14:
                                wifi_info['frequency'] = 2484
                            else:
                                wifi_info['frequency'] = 2407 + (channel * 5)
                        else:
                            wifi_info['band'] = '5 GHz'
                            wifi_info['frequency'] = 5000 + (channel * 5)
                    
                    # Default interface on macOS
                    wifi_info['interface'] = 'en0'
            else:
                # Fallback: use networksetup
                result = subprocess.run(
                    ['networksetup', '-getairportnetwork', 'en0'],
                    capture_output=True,
                    text=True,
                    timeout=10
                )
                
                if result.returncode == 0 and 'Current Wi-Fi Network' in result.stdout:
                    ssid_match = re.search(r'Current Wi-Fi Network:\s*(.+)', result.stdout)
                    if ssid_match:
                        wifi_info['ssid'] = ssid_match.group(1).strip()
                    wifi_info['interface'] = 'en0'
                        
        except subprocess.TimeoutExpired:
            print("Timeout getting WiFi info")
        except Exception as e:
            print(f"Error getting WiFi info on macOS: {e}")
        
        return wifi_info
    
    def get_network_details(self):
        """Get comprehensive network details for the current connection."""
        network_details = {
            'ssid': None,
            'bssid': None,
            'signal_dbm': None,
            'interface': None,
            'band': None,
            'localIp': self.get_local_ip(),
            'default_gateway_ip': self.get_default_gateway(),
            'device_fingerprint': self.generate_device_fingerprint(),
            'mac_address': self.get_mac_address(),
            'channel': None,
            'frequency': None
        }
        
        # Get WiFi-specific info based on platform
        current_platform = platform.system()
        
        if current_platform == 'Windows':
            wifi_info = self.get_wifi_info_windows()
        elif current_platform == 'Darwin':  # macOS
            wifi_info = self.get_wifi_info_macos()
        else:
            # Linux or other - basic info only
            wifi_info = {}
        
        # Merge WiFi info into network details
        for key in ['ssid', 'bssid', 'signal_dbm', 'interface', 'band', 'channel', 'frequency']:
            if wifi_info.get(key):
                network_details[key] = wifi_info[key]
        
        return network_details
    
    def check_connection(self):
        """Check if server is reachable."""
        try:
            response = requests.get(
                f"{self.base_url}/api/client/ping",
                timeout=5
            )
            self.is_online = response.status_code == 200
            self.last_error = None
            return self.is_online
        except requests.exceptions.ConnectionError:
            self.is_online = False
            self.last_error = "Cannot connect to server. Check your internet connection."
            return False
        except requests.exceptions.Timeout:
            self.is_online = False
            self.last_error = "Server connection timed out. Please try again."
            return False
        except Exception as e:
            self.is_online = False
            self.last_error = f"Connection error: {str(e)}"
            return False
    
    def get_flaglist(self, current_version=0):
        """
        Fetch flaglist from server.
        Returns (needs_update, programs, software, version, auto_report) or (False, None, None, None, None) on error.
        """
        try:
            response = requests.get(
                f"{self.base_url}/api/client/flaglist",
                params={"version": current_version},
                timeout=self.timeout
            )
            
            if response.status_code == 200:
                data = response.json()
                self.is_online = True
                self.last_error = None
                
                # Extract auto-report settings
                auto_report = data.get('autoReport', {
                    'enabled': True,
                    'intervalMinutes': 30,
                    'frequency': 3
                })
                
                return (
                    data.get('needsUpdate', False),
                    data.get('programs', []),
                    data.get('software', []),
                    data.get('version', current_version),
                    auto_report
                )
            else:
                self.last_error = f"Server error: {response.status_code}"
                return (False, None, None, None, None)
                
        except requests.exceptions.ConnectionError:
            self.is_online = False
            self.last_error = "Cannot connect to server. Running in offline mode."
            return (False, None, None, None, None)
        except requests.exceptions.Timeout:
            self.is_online = False
            self.last_error = "Server connection timed out."
            return (False, None, None, None, None)
        except Exception as e:
            self.is_online = False
            self.last_error = f"Error fetching flaglist: {str(e)}"
            return (False, None, None, None, None)
    
    def submit_data(self, name, roll_number, email, all_processes, all_software):
        """
        Submit scan data to server.
        Returns (success, message, submission_id).
        """
        try:
            # Get comprehensive network details
            network_details = self.get_network_details()
            
            payload = {
                "name": name,
                "rollNumber": roll_number,
                "email": email,
                "ipAddress": network_details.get('localIp', self.get_local_ip()),
                "buildHash": self.build_hash,
                "platform": platform.system(),
                "processes": all_processes,
                "software": all_software,
                "networkDetails": network_details
            }
            
            response = requests.post(
                f"{self.base_url}/api/client/submit",
                json=payload,
                timeout=self.timeout
            )
            
            if response.status_code == 200:
                data = response.json()
                self.is_online = True
                self.last_error = None
                return (True, data.get('message', 'Submitted successfully'), data.get('submissionId'))
            else:
                error_data = response.json()
                self.last_error = error_data.get('message', error_data.get('error', 'Submission failed'))
                return (False, self.last_error, None)
                
        except requests.exceptions.ConnectionError:
            self.is_online = False
            self.last_error = "Cannot connect to server. Please check your internet connection and try again."
            return (False, self.last_error, None)
        except requests.exceptions.Timeout:
            self.is_online = False
            self.last_error = "Server connection timed out. Please try again."
            return (False, self.last_error, None)
        except Exception as e:
            self.is_online = False
            self.last_error = f"Submission error: {str(e)}"
            return (False, self.last_error, None)
