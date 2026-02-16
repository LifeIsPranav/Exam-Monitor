"""
Build Script - Converts Python to C and then to EXE
This ensures hard reverse engineering protection and better performance.
All outputs are stored in the build/ folder.
"""

import os
import sys
import shutil
import subprocess
from pathlib import Path
from dotenv import load_dotenv

# Load environment variables from .env file
load_dotenv()


# Configuration
BUILD_DIR = Path("build")
DIST_DIR = BUILD_DIR / "dist"
TEMP_DIR = BUILD_DIR / "temp"
CYTHON_DIR = BUILD_DIR / "cython_output"
APP_NAME = "ExamMonitor"

# Code Signing Configuration (loaded from .env file)
CERT_NAME = "ExamMonitor"
ORGANIZATION_NAME = os.getenv("ORGANIZATION_NAME", "Your Organization")
CERT_PASSWORD = os.getenv("CERT_PASSWORD", "default_password")
CERT_FILE = BUILD_DIR / "code_signing_cert.pfx"


def clean_build_dir():
    """Clean the build directory"""
    print("\n[1/6] Cleaning build directory...")
    if BUILD_DIR.exists():
        try:
            shutil.rmtree(BUILD_DIR)
        except PermissionError:
            print("  [!] Some files are locked, attempting forceful cleanup...")
            import time
            time.sleep(1)
            try:
                # Try again with error handler
                def handle_remove_readonly(func, path, exc):
                    import stat
                    os.chmod(path, stat.S_IWRITE)
                    func(path)
                shutil.rmtree(BUILD_DIR, onerror=handle_remove_readonly)
            except Exception as e:
                print(f"  [!] Could not fully clean build dir: {e}")
                print("  [!] Continuing with existing build directory...")
    BUILD_DIR.mkdir(exist_ok=True)
    CYTHON_DIR.mkdir(exist_ok=True)
    TEMP_DIR.mkdir(exist_ok=True)
    print("[OK] Build directory cleaned")


def generate_build_hash():
    """Generate build hash for integrity verification"""
    print("\n[2/6] Generating build hash...")
    result = subprocess.run([sys.executable, "generate_build_hash.py"], 
                          capture_output=True, text=True)
    if result.returncode != 0:
        print(f"[FAIL] Error generating hash: {result.stderr}")
        return False
    print(f"[OK] Build hash generated")
    return True


def cythonize_files():
    """Convert Python files to C using Cython"""
    print("\n[3/6] Converting Python to C using Cython...")
    
    # Files to cythonize (excluding main.py and __init__.py files)
    files_to_compile = []
    
    # Core modules
    for file in Path("core").glob("*.py"):
        if file.name != "__init__.py":
            files_to_compile.append(str(file))
    
    # UI modules
    for file in Path("ui").glob("*.py"):
        if file.name != "__init__.py":
            files_to_compile.append(str(file))
    
    if not files_to_compile:
        print("[FAIL] No files to cythonize")
        return False
    
    # Cythonize each file
    success = True
    for py_file in files_to_compile:
        print(f"  Compiling: {py_file}")
        c_file = CYTHON_DIR / Path(py_file).with_suffix(".c").name
        
        # Run Cython compiler
        cmd = [sys.executable, "-m", "cython", "--embed", "-3", py_file, "-o", str(c_file)]
        result = subprocess.run(cmd, capture_output=True, text=True)
        
        if result.returncode != 0:
            print(f"  [FAIL] Failed to compile {py_file}")
            print(f"    Error: {result.stderr}")
            success = False
        else:
            print(f"  [OK] Compiled {py_file} to C")
    
    return success


def compile_c_to_pyd():
    """Compile C files to Python extensions (.pyd)"""
    print("\n[4/6] Compiling C to Python extensions...")
    
    # Create a setup.py for building extensions
    setup_content = '''
from setuptools import setup, Extension
from Cython.Build import cythonize
import sys

# Core extensions
core_extensions = [
'''
    
    # Add core modules
    for file in Path("core").glob("*.py"):
        if file.name != "__init__.py":
            module_name = f"core.{file.stem}"
            file_path = str(file).replace("\\", "/")
            setup_content += f'    Extension("{module_name}", ["{file_path}"], extra_compile_args=["/O2"]),\n'
    
    # Add UI modules
    for file in Path("ui").glob("*.py"):
        if file.name != "__init__.py":
            module_name = f"ui.{file.stem}"
            file_path = str(file).replace("\\", "/")
            setup_content += f'    Extension("{module_name}", ["{file_path}"], extra_compile_args=["/O2"]),\n'
    
    setup_content += ''']

setup(
    name="ExamMonitorCore",
    ext_modules=cythonize(core_extensions, compiler_directives={'language_level': 3}),
)
'''
    
    # Write setup.py to temp directory
    setup_file = TEMP_DIR / "setup.py"
    setup_file.write_text(setup_content)
    
    # Build extensions
    print("  Building extensions...")
    cmd = [sys.executable, str(setup_file), "build_ext", "--inplace", 
           f"--build-temp={TEMP_DIR}", f"--build-lib={BUILD_DIR}"]
    
    result = subprocess.run(cmd, capture_output=True, text=True, cwd=os.getcwd())
    
    if result.returncode != 0:
        print(f"  [FAIL] Failed to compile C extensions")
        print(f"    Error: {result.stderr}")
        return False
    
    print("  [OK] C extensions compiled successfully")
    return True


def create_pyinstaller_spec():
    """Create PyInstaller spec file"""
    print("\n[5/6] Creating PyInstaller configuration...")
    
    # Get absolute paths
    client_dir = Path(__file__).parent
    main_path = client_dir / "main.py"
    config_dir = client_dir / "config"
    icon_path = client_dir / "assets" / "app_icon.ico"
    
    # Check if icon exists, if not create it
    if not icon_path.exists():
        print("  Creating application icon...")
        import subprocess
        subprocess.run([sys.executable, "generate_icon.py"], capture_output=True)
    
    icon_param = f"icon=r'{icon_path}'" if icon_path.exists() else "icon=None"
    
    assets_dir = client_dir / "assets"
    
    spec_content = f'''# -*- mode: python ; coding: utf-8 -*-

block_cipher = None

a = Analysis(
    [r'{main_path}'],
    pathex=[r'{client_dir}'],
    binaries=[],
    datas=[
        (r'{config_dir / "build_info.json"}', 'config'),
        (r'{config_dir / "settings.json"}', 'config'),
        (r'{assets_dir}', 'assets'),
    ],
    hiddenimports=[
        'customtkinter',
        'psutil',
        'requests',
        'tkinter',
        'PIL',
    ],
    hookspath=[],
    hooksconfig={{}},
    runtime_hooks=[],
    excludes=[],
    win_no_prefer_redirects=False,
    win_private_assemblies=False,
    cipher=block_cipher,
    noarchive=False,
)

pyz = PYZ(a.pure, a.zipped_data, cipher=block_cipher)

exe = EXE(
    pyz,
    a.scripts,
    a.binaries,
    a.zipfiles,
    a.datas,
    [],
    name='{APP_NAME}',
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=True,
    upx_exclude=[],
    runtime_tmpdir=None,
    console=False,
    disable_windowed_traceback=False,
    argv_emulation=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
    {icon_param},
)
'''
    
    spec_file = BUILD_DIR / f"{APP_NAME}.spec"
    spec_file.write_text(spec_content)
    print(f"  [OK] Spec file created: {spec_file}")
    return spec_file


def create_self_signed_certificate():
    """Create a self-signed code signing certificate"""
    print("\n[6/8] Creating code signing certificate...")
    
    if CERT_FILE.exists():
        print(f"  [OK] Certificate already exists: {CERT_FILE}")
        return True
    
    # PowerShell script to create self-signed certificate
    ps_script = f'''
$cert = New-SelfSignedCertificate `
    -Type CodeSigningCert `
    -Subject "CN={ORGANIZATION_NAME}, O={ORGANIZATION_NAME}, C=US" `
    -CertStoreLocation "Cert:\\CurrentUser\\My" `
    -KeyUsage DigitalSignature `
    -KeyLength 2048 `
    -KeyAlgorithm RSA `
    -HashAlgorithm SHA256 `
    -NotAfter (Get-Date).AddYears(5)

$certPassword = ConvertTo-SecureString -String "{CERT_PASSWORD}" -Force -AsPlainText
$certPath = "{str(CERT_FILE.absolute()).replace(chr(92), chr(92)+chr(92))}"

Export-PfxCertificate -Cert $cert -FilePath $certPath -Password $certPassword | Out-Null

Write-Host "Certificate created: $certPath"
'''
    
    try:
        result = subprocess.run(
            ["powershell", "-Command", ps_script],
            capture_output=True,
            text=True,
            encoding='utf-8',
            errors='replace'
        )
        
        if result.returncode != 0 or not CERT_FILE.exists():
            print(f"  [FAIL] Failed to create certificate")
            print(f"    Error: {result.stderr}")
            return False
        
        print(f"  [OK] Certificate created: {CERT_FILE}")
        return True
        
    except Exception as e:
        print(f"  [FAIL] Error creating certificate: {e}")
        return False


def sign_executable(exe_path):
    """Sign the executable with the code signing certificate"""
    print("\n[7/8] Signing executable...")
    
    if not CERT_FILE.exists():
        print(f"  [!] Certificate not found, skipping signing")
        return True
    
    # Wait for PyInstaller to fully release the file
    import time
    print("  Waiting for file to be released...")
    time.sleep(4)
    
    # Use signtool.exe from Windows SDK
    # Try common installation paths
    signtool_paths = [
        r"C:\Program Files (x86)\Windows Kits\10\App Certification Kit\signtool.exe",
        r"C:\Program Files (x86)\Windows Kits\10\bin\10.0.22621.0\x64\signtool.exe",
        r"C:\Program Files (x86)\Windows Kits\10\bin\x64\signtool.exe",
        r"C:\Program Files (x86)\Microsoft SDKs\Windows\v10.0A\bin\NETFX 4.8 Tools\signtool.exe",
    ]
    
    # Find Windows Kits directory and search for signtool
    windows_kits_bin = Path(r"C:\Program Files (x86)\Windows Kits\10\bin")
    if windows_kits_bin.exists():
        for version_dir in windows_kits_bin.glob("10.*"):
            signtool_path = version_dir / "x64" / "signtool.exe"
            if signtool_path.exists():
                signtool_paths.insert(0, str(signtool_path))
                break
    
    signtool = None
    for path in signtool_paths:
        if Path(path).exists():
            signtool = path
            break
    
    if not signtool:
        print(f"  [!] signtool.exe not found. Install Windows SDK to enable signing.")
        print(f"  [!] Download from: https://developer.microsoft.com/windows/downloads/windows-sdk/")
        print(f"  [!] Executable built but not signed.")
        return True
    
    # Sign the executable (without timestamp server for faster builds)
    cmd = [
        signtool,
        "sign",
        "/f", str(CERT_FILE.absolute()),
        "/p", CERT_PASSWORD,
        "/fd", "SHA256",
        "/v",
        str(exe_path.absolute())
    ]
    
    try:
        result = subprocess.run(cmd, capture_output=True, text=True, encoding='utf-8', errors='replace')
        
        if result.returncode == 0:
            print(f"  [OK] Executable signed successfully!")
            print(f"  [OK] Publisher: {ORGANIZATION_NAME}")
            return True
        else:
            print(f"  [FAIL] Failed to sign executable")
            print(f"    Error: {result.stderr}")
            return False
            
    except Exception as e:
        print(f"  [FAIL] Error signing executable: {e}")
        return False


def build_executable(spec_file):
    """Build the final executable using PyInstaller"""
    print("\n[8/8] Building final executable...")
    
    cmd = [
        sys.executable, "-m", "PyInstaller",
        str(spec_file),
        "--clean",
        "--noconfirm",
        f"--distpath={DIST_DIR}",
        f"--workpath={TEMP_DIR}",
    ]
    
    print(f"  Running PyInstaller...")
    result = subprocess.run(cmd, capture_output=True, text=True)
    
    if result.returncode != 0:
        print(f"  [FAIL] Failed to build executable")
        print(f"    Error: {result.stderr}")
        return False
    
    exe_path = DIST_DIR / f"{APP_NAME}.exe"
    if exe_path.exists():
        size_mb = exe_path.stat().st_size / (1024 * 1024)
        print(f"  [OK] Executable built successfully!")
        print(f"  [OK] Location: {exe_path}")
        print(f"  [OK] Size: {size_mb:.2f} MB")
        return exe_path
    else:
        print(f"  [FAIL] Executable not found at {exe_path}")
        return None


def main():
    """Main build process"""
    print("="*70)
    print("  EXAM MONITOR - SECURE BUILD PROCESS")
    print("  Converting Python → C → EXE for maximum security")
    print("="*70)
    
    try:
        # Step 1: Clean build directory
        clean_build_dir()
        
        # Step 2: Generate build hash
        if not generate_build_hash():
            print("\n[FAIL] Build failed at hash generation step")
            return 1
        
        # Step 3: Cythonize Python files
        if not cythonize_files():
            print("\n[FAIL] Build failed at Cython compilation step")
            return 1
        
        # Step 4: Compile C to Python extensions
        if not compile_c_to_pyd():
            print("\n[FAIL] Build failed at C compilation step")
            return 1
        
        # Step 5: Create PyInstaller spec
        spec_file = create_pyinstaller_spec()
        
        # Step 6: Create code signing certificate
        if not create_self_signed_certificate():
            print("\n[!] Warning: Certificate creation failed, continuing without signing")
        
        # Step 7: Build executable
        exe_path = build_executable(spec_file)
        if not exe_path:
            print("\n[FAIL] Build failed at executable creation step")
            return 1
        
        # Step 8: Sign the executable
        sign_executable(exe_path)
        
        print("\n" + "="*70)
        print("  [SUCCESS] BUILD COMPLETED SUCCESSFULLY!")
        print("="*70)
        print(f"\n  Your secure executable is ready at:")
        print(f"  {DIST_DIR / APP_NAME}.exe")
        print(f"\n  Publisher: {ORGANIZATION_NAME}")
        print(f"  Build artifacts stored in: {BUILD_DIR}")
        print("="*70)
        print(f"\n  [!] IMPORTANT:")
        print(f"  - For production, get a real code signing certificate")
        print(f"  - Self-signed certs will still show warnings on other PCs")
        print("="*70)
        
        return 0
        
    except Exception as e:
        print(f"\n[FAIL] Unexpected error during build: {e}")
        import traceback
        traceback.print_exc()
        return 1


if __name__ == "__main__":
    sys.exit(main())
