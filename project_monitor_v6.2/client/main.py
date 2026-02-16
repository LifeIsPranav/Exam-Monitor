"""
Exam Monitor Client
Main entry point for the client application.
"""

import sys
import os
import tkinter as tk
from tkinter import messagebox

# Add parent directory to path for imports
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from core.vm_detector import is_running_on_vm


def show_vm_error():
    """Show error dialog when VM is detected."""
    # Create a minimal root window (hidden)
    root = tk.Tk()
    root.withdraw()  # Hide the main window
    
    # Show error message
    messagebox.showerror(
        "Virtual Machine Detected",
        "This application is running on a virtual machine.\n\n"
        "The Exam Monitor Client can only run on physical machines.\n\n"
        "Please run this application on your actual computer.",
        parent=root
    )
    
    root.destroy()
    sys.exit(1)


def main():
    # Check for virtual machine before starting the application
    print("Checking system environment...")
    
    if is_running_on_vm(sensitivity=2):
        print("ERROR: Virtual machine detected!")
        show_vm_error()
        return
    
    print("System check passed. Starting application...")
    
    # Import here to avoid loading UI if VM is detected
    from ui.app import ExamMonitorClient
    
    app = ExamMonitorClient()
    app.mainloop()


if __name__ == "__main__":
    main()
