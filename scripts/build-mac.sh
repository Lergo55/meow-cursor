#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
version=$(plutil -extract version raw package.json)
mkdir -p dist native/bin
work=$(mktemp -d "$PWD/dist/build.XXXXXX")
trap 'rm -rf "$work"' EXIT
zip="${1:-$work/electron.zip}"
if [[ $# == 0 ]]; then
  curl -fL --retry 3 https://github.com/electron/electron/releases/download/v35.7.5/electron-v35.7.5-darwin-arm64.zip -o "$zip"
fi
echo "2fe3a3cfad607a8c1627f6f2bb9834f959c665ef575b663206db11929634b92f  $zip" | shasum -a 256 -c -
swiftc -O -target arm64-apple-macos12.0 native/mac-hook.swift -o native/bin/mac-hook
ditto -xk "$zip" "$work"
bundle="$work/MeowCursor.app"
mv "$work/Electron.app" "$bundle"
c="$bundle/Contents"
r="$c/Resources"
mv "$c/MacOS/Electron" "$c/MacOS/MeowCursor"
for key in CFBundleName CFBundleDisplayName CFBundleExecutable; do
  plutil -replace "$key" -string MeowCursor "$c/Info.plist"
done
plutil -replace CFBundleIdentifier -string com.meowcursor.app "$c/Info.plist"
plutil -replace CFBundleShortVersionString -string "$version" "$c/Info.plist"
plutil -replace CFBundleVersion -string "$version" "$c/Info.plist"
plutil -replace LSMinimumSystemVersion -string 12.0 "$c/Info.plist"
rm -f "$r/default_app.asar"
mkdir -p "$r/app" "$r/native/bin" "$work/icon.iconset"
cp -R src package.json LICENSE "$r/app/"
cp -R presets "$r/"
cp native/bin/mac-hook "$r/native/bin/"
cp "$work/LICENSE" "$r/LICENSE.electron"
cp "$work/LICENSES.chromium.html" "$r/"
for n in 16 32 128 256 512; do
  sips -z "$n" "$n" build/icon.png --out "$work/icon.iconset/icon_${n}x${n}.png" >/dev/null
  sips -z "$((2*n))" "$((2*n))" build/icon.png --out "$work/icon.iconset/icon_${n}x${n}@2x.png" >/dev/null
done
iconutil -c icns "$work/icon.iconset" -o "$r/electron.icns"
codesign --force -s - "$r/native/bin/mac-hook"
codesign --force --deep -s - "$bundle"
codesign -v --deep --strict "$bundle"
rm -rf dist/MeowCursor.app
mv "$bundle" dist/
ditto -c -k --keepParent dist/MeowCursor.app dist/MeowCursor-mac-arm64.zip
