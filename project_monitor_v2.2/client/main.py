"""
Exam Monitor Client
Main entry point for the client application.
"""

import sys
import os

# Add parent directory to path for imports
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from ui.app import ExamMonitorClient


def main():
    app = ExamMonitorClient()
    app.mainloop()


if __name__ == "__main__":
    main()
