#!/bin/zsh
set -euo pipefail

APP_SRC_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(cd "$APP_SRC_DIR/.." && pwd)"
USERSCRIPT_SRC="$PROJECT_DIR/dist/ytm-immersion-mod.user.js"
if [[ ! -f "$USERSCRIPT_SRC" ]]; then
  USERSCRIPT_SRC="$PROJECT_DIR/dist/ytm-immersion-safari.user.js"
fi
BUILD_DIR="$APP_SRC_DIR/build"
APP_NAME="YTM Immersion.app"
APP_BUNDLE="$BUILD_DIR/$APP_NAME"
INSTALL_DIR="$HOME/Applications"
INSTALL_PATH="$INSTALL_DIR/$APP_NAME"

NO_INSTALL=false
BUILD_DMG=false
for arg in "$@"; do
  case "$arg" in
    --no-install) NO_INSTALL=true ;;
    --dmg) BUILD_DMG=true ;;
  esac
done

if [[ ! -f "$USERSCRIPT_SRC" ]]; then
  echo "[build-app] dist/ytm-immersion-safari.user.js not found. Run 'npm install && npm run sync-upstream && npm run build' first."
  exit 1
fi

echo "[build-app] Compiling native Swift WebKit app..."
rm -rf "$BUILD_DIR"
mkdir -p "$APP_BUNDLE/Contents/MacOS" "$APP_BUNDLE/Contents/Resources"

swiftc \
  -O \
  -target arm64-apple-macosx14.0 \
  -framework AppKit \
  -framework WebKit \
  -framework Foundation \
  "$APP_SRC_DIR/Sources/main.swift" \
  -o "$BUILD_DIR/YTMImmersion-arm64"

if swiftc \
  -O \
  -target x86_64-apple-macosx14.0 \
  -framework AppKit \
  -framework WebKit \
  -framework Foundation \
  "$APP_SRC_DIR/Sources/main.swift" \
  -o "$BUILD_DIR/YTMImmersion-x86_64" 2>/dev/null; then
  lipo -create \
    "$BUILD_DIR/YTMImmersion-arm64" \
    "$BUILD_DIR/YTMImmersion-x86_64" \
    -output "$APP_BUNDLE/Contents/MacOS/YTMImmersion"
  echo "[build-app] Built Universal Binary (arm64 + x86_64)"
else
  cp "$BUILD_DIR/YTMImmersion-arm64" "$APP_BUNDLE/Contents/MacOS/YTMImmersion"
  echo "[build-app] Built Apple Silicon Binary (arm64)"
fi

cp "$APP_SRC_DIR/Info.plist" "$APP_BUNDLE/Contents/Info.plist"
cp "$USERSCRIPT_SRC" "$APP_BUNDLE/Contents/Resources/ytm-immersion-safari.user.js"

# Optional user-supplied custom icon (not bundled in this repository)
CUSTOM_ICON="$APP_SRC_DIR/Resources/AppIcon.icns"
if [[ -f "$CUSTOM_ICON" ]]; then
  cp "$CUSTOM_ICON" "$APP_BUNDLE/Contents/Resources/AppIcon.icns"
  echo "[build-app] Applied custom icon from macos-app/Resources/AppIcon.icns"
else
  echo "[build-app] No custom icon found; using default macOS application icon."
  echo "[build-app] Tip: Place your own AppIcon.icns in macos-app/Resources/ or change the icon in Finder (Cmd+I)."
fi

codesign --force --deep --sign - "$APP_BUNDLE"

if [[ "$BUILD_DMG" == true ]]; then
  STAGE_DIR="$BUILD_DIR/dmg-stage"
  DMG_DIR="$APP_SRC_DIR/dist"
  DMG_PATH="$DMG_DIR/YTM-Immersion-macOS.dmg"
  mkdir -p "$STAGE_DIR" "$DMG_DIR"
  cp -R "$APP_BUNDLE" "$STAGE_DIR/$APP_NAME"
  ln -s /Applications "$STAGE_DIR/Applications"
  rm -f "$DMG_PATH"
  hdiutil create -volname "YTM Immersion" -srcfolder "$STAGE_DIR" -ov -format UDZO "$DMG_PATH"
  echo "[build-app] Created local DMG -> $DMG_PATH"
fi

if [[ "$NO_INSTALL" == false ]]; then
  mkdir -p "$INSTALL_DIR"
  rm -rf "$INSTALL_PATH"
  cp -R "$APP_BUNDLE" "$INSTALL_PATH"
  echo "[build-app] ✅ Built and installed -> $INSTALL_PATH"
else
  echo "[build-app] ✅ Built (skipped install) -> $APP_BUNDLE"
fi
