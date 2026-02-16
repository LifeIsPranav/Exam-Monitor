#!/bin/bash
#
# Build script for Exam Monitor macOS Client
# Compiles the Swift source files into a macOS .app bundle
#
set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
BUILD_DIR="$SCRIPT_DIR/build"
APP_NAME="ExamMonitor"
APP_BUNDLE="$BUILD_DIR/$APP_NAME.app"

echo "🔨 Building Exam Monitor macOS Client..."

# Clean previous build
rm -rf "$BUILD_DIR"
mkdir -p "$BUILD_DIR"

# Create .app bundle structure
mkdir -p "$APP_BUNDLE/Contents/MacOS"
mkdir -p "$APP_BUNDLE/Contents/Resources"

# Copy Info.plist
cp "$SCRIPT_DIR/ExamMonitor/Info.plist" "$APP_BUNDLE/Contents/Info.plist"

# Copy config files as resources
cp "$SCRIPT_DIR/ExamMonitor/config/settings.json" "$APP_BUNDLE/Contents/Resources/"
cp "$SCRIPT_DIR/ExamMonitor/config/build_info.json" "$APP_BUNDLE/Contents/Resources/"
cp "$SCRIPT_DIR/ExamMonitor/config/network_config.json" "$APP_BUNDLE/Contents/Resources/"

# Copy icon assets
if [ -f "$SCRIPT_DIR/ExamMonitor/assets/AppIcon.icns" ]; then
    cp "$SCRIPT_DIR/ExamMonitor/assets/AppIcon.icns" "$APP_BUNDLE/Contents/Resources/AppIcon.icns"
    echo "   Bundled AppIcon.icns (app icon)"
fi
if [ -f "$SCRIPT_DIR/ExamMonitor/assets/icon.png" ]; then
    cp "$SCRIPT_DIR/ExamMonitor/assets/icon.png" "$APP_BUNDLE/Contents/Resources/icon.png"
    echo "   Bundled icon.png"
fi
if [ -f "$SCRIPT_DIR/ExamMonitor/assets/menubar_icon.png" ]; then
    cp "$SCRIPT_DIR/ExamMonitor/assets/menubar_icon.png" "$APP_BUNDLE/Contents/Resources/menubar_icon.png"
    cp "$SCRIPT_DIR/ExamMonitor/assets/menubar_icon@2x.png" "$APP_BUNDLE/Contents/Resources/menubar_icon@2x.png"
    echo "   Bundled menubar_icon.png (menu bar)"
fi

# Collect all Swift source files
SWIFT_FILES=$(find "$SCRIPT_DIR/ExamMonitor" -name "*.swift" -type f)

echo "📦 Compiling Swift files..."
echo "$SWIFT_FILES" | while read f; do echo "   $(basename "$f")"; done

# Compile
swiftc \
    -o "$APP_BUNDLE/Contents/MacOS/$APP_NAME" \
    -target arm64-apple-macosx13.0 \
    -sdk $(xcrun --show-sdk-path --sdk macosx) \
    -framework SwiftUI \
    -framework AppKit \
    -framework Foundation \
    -framework SystemConfiguration \
    -framework IOKit \
    -framework CoreWLAN \
    -parse-as-library \
    $SWIFT_FILES \
    2>&1

if [ $? -eq 0 ]; then
    echo ""
    echo "✅ Build successful!"
    echo "📍 App bundle: $APP_BUNDLE"
    echo ""
    echo "To run: open $APP_BUNDLE"
    echo "Or:     $APP_BUNDLE/Contents/MacOS/$APP_NAME"
else
    echo ""
    echo "❌ Build failed!"
    exit 1
fi
