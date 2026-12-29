#!/bin/sh
# Builds dist/Cutover.app from dist/cutover.html
set -e
cd "$(dirname "$0")/.."
node build.mjs
A=dist/Cutover.app/Contents
mkdir -p "$A/MacOS" "$A/Resources"
swiftc -O mac/main.swift -o "$A/MacOS/Cutover"
cp dist/cutover.html "$A/Resources/"
I=$(mktemp -d)/Cutover.iconset; mkdir -p "$I"
swift mac/icon.swift src/icon.svg "$I"
iconutil -c icns "$I" -o "$A/Resources/Cutover.icns"
cat > "$A/Info.plist" <<P
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleName</key><string>Cutover</string><key>CFBundleExecutable</key><string>Cutover</string>
<key>CFBundleIdentifier</key><string>local.cutover</string><key>CFBundleIconFile</key><string>Cutover</string><key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>1.9.1</string><key>CFBundleVersion</key><string>11</string>
<key>LSMinimumSystemVersion</key><string>13.0</string><key>NSHighResolutionCapable</key><true/>
<key>NSAppTransportSecurity</key><dict><key>NSAllowsLocalNetworking</key><true/></dict>
</dict></plist>
P
codesign --force --sign - dist/Cutover.app
echo "dist/Cutover.app"
