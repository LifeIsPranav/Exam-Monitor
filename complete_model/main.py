"""
System Monitor Application
A modern UI application for monitoring processes and installed software.
"""

import sys
from pathlib import Path

# Add the complete_model directory to path
sys.path.insert(0, str(Path(__file__).parent))

from ui.app import run_app

if __name__ == "__main__":
    run_app()
