#!/bin/zsh
set -euo pipefail

APP_SRC_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(cd "$APP_SRC_DIR/.." && pwd)"
BUILD_DIR="$APP_SRC_DIR/build"
INSTALL_DIR="$HOME/Applications"

NO_INSTALL=false
BUILD_DMG=false
EDITION="all"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --no-install) NO_INSTALL=true; shift ;;
    --dmg) BUILD_DMG=true; shift ;;
    --edition)
      EDITION="${2:-all}"
      shift 2
      ;;
    --edition=*)
      EDITION="${1#*=}"
      shift
      ;;
    *) shift ;;
  esac
done

EDITIONS=()
case "$EDITION" in
  mod) EDITIONS=("mod") ;;
  author) EDITIONS=("author") ;;
  all) EDITIONS=("mod" "author") ;;
  *)
    echo "[build-app] Invalid --edition '$EDITION'. Use: mod, author, or all."
    exit 1
    ;;
esac

echo "[build-app] Compiling native Swift WebKit binary..."
rm -rf "$BUILD_DIR"
mkdir -p "$BUILD_DIR"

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
    -output "$BUILD_DIR/YTMImmersion-universal"
  echo "[build-app] Built Universal Binary (arm64 + x86_64)"
else
  cp "$BUILD_DIR/YTMImmersion-arm64" "$BUILD_DIR/YTMImmersion-universal"
  echo "[build-app] Built Apple Silicon Binary (arm64)"
fi

CUSTOM_ICON="$APP_SRC_DIR/Resources/AppIcon.icns"

for ed in "${EDITIONS[@]}"; do
  if [[ "$ed" == "author" ]]; then
    APP_NAME="YTM Immersion Author.app"
    BUNDLE_ID="io.github.kkkamikami.ytm-immersion-author"
    DISPLAY_NAME="YTM Immersion Author"
    USERSCRIPT_SRC="$PROJECT_DIR/dist/ytm-immersion-safari.user.js"
    DMG_NAME="YTM-Immersion-Author-macOS.dmg"
    VOL_NAME="YTM Immersion Author"
  else
    APP_NAME="YTM Immersion.app"
    BUNDLE_ID="io.github.kkkamikami.ytm-immersion"
    DISPLAY_NAME="YTM Immersion"
    USERSCRIPT_SRC="$PROJECT_DIR/dist/ytm-immersion-mod.user.js"
    DMG_NAME="YTM-Immersion-Mod-macOS.dmg"
    VOL_NAME="YTM Immersion Mod"
  fi

  if [[ ! -f "$USERSCRIPT_SRC" ]]; then
    echo "[build-app] $USERSCRIPT_SRC not found. Run 'npm install && npm run sync-upstream && npm run build' first."
    exit 1
  fi

  APP_BUNDLE="$BUILD_DIR/$APP_NAME"
  mkdir -p "$APP_BUNDLE/Contents/MacOS" "$APP_BUNDLE/Contents/Resources"

  cp "$BUILD_DIR/YTMImmersion-universal" "$APP_BUNDLE/Contents/MacOS/YTMImmersion"
  cp "$APP_SRC_DIR/Info.plist" "$APP_BUNDLE/Contents/Info.plist"
  cp "$USERSCRIPT_SRC" "$APP_BUNDLE/Contents/Resources/ytm-immersion-safari.user.js"

  /usr/libexec/PlistBuddy -c "Set :CFBundleIdentifier $BUNDLE_ID" "$APP_BUNDLE/Contents/Info.plist"
  /usr/libexec/PlistBuddy -c "Set :CFBundleName $DISPLAY_NAME" "$APP_BUNDLE/Contents/Info.plist"
  /usr/libexec/PlistBuddy -c "Set :CFBundleDisplayName $DISPLAY_NAME" "$APP_BUNDLE/Contents/Info.plist"
  /usr/libexec/PlistBuddy -c "Add :YTMImmersionEdition string $ed" "$APP_BUNDLE/Contents/Info.plist" 2>/dev/null \
    || /usr/libexec/PlistBuddy -c "Set :YTMImmersionEdition $ed" "$APP_BUNDLE/Contents/Info.plist"

  if [[ -f "$CUSTOM_ICON" ]]; then
    cp "$CUSTOM_ICON" "$APP_BUNDLE/Contents/Resources/AppIcon.icns"
    echo "[build-app] ($ed) Applied custom icon from macos-app/Resources/AppIcon.icns"
  else
    echo "[build-app] ($ed) No custom icon found; using default macOS application icon."
  fi

  codesign --force --deep --sign - "$APP_BUNDLE"

  if [[ "$BUILD_DMG" == true ]]; then
    STAGE_DIR="$BUILD_DIR/dmg-stage-$ed"
    DMG_DIR="$APP_SRC_DIR/dist"
    DMG_PATH="$DMG_DIR/$DMG_NAME"
    rm -rf "$STAGE_DIR"
    mkdir -p "$STAGE_DIR" "$DMG_DIR"
    cp -R "$APP_BUNDLE" "$STAGE_DIR/$APP_NAME"
    ln -s /Applications "$STAGE_DIR/Applications"
    rm -f "$DMG_PATH"
    hdiutil create -volname "$VOL_NAME" -srcfolder "$STAGE_DIR" -ov -format UDZO "$DMG_PATH"
    echo "[build-app] Created local DMG -> $DMG_PATH"
  fi

  if [[ "$NO_INSTALL" == false ]]; then
    mkdir -p "$INSTALL_DIR"
    rm -rf "$INSTALL_DIR/$APP_NAME"
    cp -R "$APP_BUNDLE" "$INSTALL_DIR/$APP_NAME"
    echo "[build-app] ✅ Built and installed ($ed) -> $INSTALL_DIR/$APP_NAME"
  else
    echo "[build-app] ✅ Built ($ed, skipped install) -> $APP_BUNDLE"
  fi
done
