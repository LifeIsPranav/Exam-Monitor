"""
Server Client
Handles communication with the backend server.
"""

import requests
from datetime import datetime


class ServerClient:
    """Client for communicating with the exam monitor server."""
    
    def __init__(self, base_url="http://localhost:5000"):
        self.base_url = base_url.rstrip('/')
        self.timeout = 10  # seconds
        self.is_online = False
        self.last_error = None
    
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
            payload = {
                "name": name,
                "rollNumber": roll_number,
                "email": email,
                "processes": all_processes,
                "software": all_software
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
                self.last_error = error_data.get('error', 'Submission failed')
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
