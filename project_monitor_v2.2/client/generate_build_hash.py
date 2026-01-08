"""
Build Hash Generator
Generates a unique hash for this build based on core source files.
Run this script whenever you create a new official build.
"""

import hashlib
import os
import json
from pathlib import Path


def calculate_file_hash(filepath):
    """Calculate SHA256 hash of a file."""
    sha256_hash = hashlib.sha256()
    with open(filepath, "rb") as f:
        for byte_block in iter(lambda: f.read(4096), b""):
            sha256_hash.update(byte_block)
    return sha256_hash.hexdigest()


def generate_build_hash():
    """Generate a unique hash for this build based on all source files."""
    
    # Files to include in hash calculation
    files_to_hash = [
        'main.py',
        'core/__init__.py',
        'core/config_manager.py',
        'core/process_monitor.py',
        'core/server_client.py',
        'core/software_monitor.py',
        'ui/__init__.py',
        'ui/app.py',
        'ui/theme.py'
    ]
    
    # Get the client directory
    client_dir = Path(__file__).parent
    
    # Calculate combined hash
    combined_hash = hashlib.sha256()
    
    print("Calculating build hash from files:")
    for file_path in files_to_hash:
        full_path = client_dir / file_path
        if full_path.exists():
            file_hash = calculate_file_hash(full_path)
            combined_hash.update(file_hash.encode())
            print(f"  [OK] {file_path}")
        else:
            print(f"  [FAIL] {file_path} (not found)")
    
    build_hash = combined_hash.hexdigest()
    
    # Generate build info
    build_info = {
        "build_hash": build_hash,
        "version": "2.1.0",
        "build_date": None  # Will be set when hash is generated
    }
    
    # Save to build_info.json
    build_info_path = client_dir / 'config' / 'build_info.json'
    build_info_path.parent.mkdir(exist_ok=True)
    
    import datetime
    build_info["build_date"] = datetime.datetime.now().isoformat()
    
    with open(build_info_path, 'w') as f:
        json.dump(build_info, f, indent=2)
    
    print(f"\n{'='*60}")
    print(f"Build Hash: {build_hash}")
    print(f"Version: {build_info['version']}")
    print(f"Build Date: {build_info['build_date']}")
    print(f"{'='*60}")
    print(f"\nBuild info saved to: {build_info_path}")
    print(f"\n[!] IMPORTANT: Add this hash to your server's approved builds list!")
    
    return build_hash, build_info


if __name__ == "__main__":
    generate_build_hash()
