#!/usr/bin/env bash
set -euo pipefail

arch=${1:?Pass aarch64 or x86_64}
case "$arch" in
  aarch64) cpu=arm64 ;;
  x86_64) cpu=x86_64 ;;
  *) echo "Unsupported architecture $arch" >&2; exit 1 ;;
esac

release="${CARGO_TARGET_DIR:-src-tauri/target}/$arch-apple-darwin/release"
out="${ARTIFACT_DIR:-artifacts}"
dmg="$out/Specter-$arch.dmg"
mkdir -p "$out"
work=$(mktemp -d "${RUNNER_TEMP:-${TMPDIR:-/tmp}}/specter.XXXXXXXX")
keychain="$work/release.keychain-db"
cleanup() {
  if [[ -f "$keychain" ]]; then security delete-keychain "$keychain" || true; fi
  rm -rf "$work"
}
trap cleanup EXIT

app="$work/disk/Specter.app"
binary="$app/Contents/MacOS/Specter"
mkdir "$work/disk"
ditto "$release/bundle/macos/Specter.app" "$app"
ln -s /Applications "$work/disk/Applications"
lipo "$binary" -verify_arch "$cpu"
symbols=$(cd "$release/Specter.dSYM" && pwd -P)
uuid=$(dwarfdump --uuid "$binary" | awk '{print $2}')
[[ -n "$uuid" && "$uuid" == "$(dwarfdump --uuid "$symbols" | awk '{print $2}')" ]]
ditto -c -k --keepParent "$symbols" "$out/Specter-$arch.dSYM.zip"
strip -x "$binary"

notarize=false
if [[ -n "${APPLE_NOTARIZATION_KEY:-}${APPLE_NOTARIZATION_KEY_ID:-}${APPLE_NOTARIZATION_ISSUER_ID:-}${APPLE_NOTARIZATION_TEAM:-}" ]]; then
  : "${APPLE_NOTARIZATION_KEY:?Missing Apple API private key}"
  : "${APPLE_NOTARIZATION_KEY_ID:?Missing Apple API key ID}"
  : "${APPLE_NOTARIZATION_ISSUER_ID:?Missing Apple issuer ID}"
  : "${APPLE_NOTARIZATION_TEAM:?Missing Apple team ID}"
  : "${MACOS_CERTIFICATE:?Notarization requires a Developer ID certificate}"
  notarize=true
fi

sign=(--force --sign - --timestamp=none)
if [[ -n "${MACOS_CERTIFICATE:-}${MACOS_CERTIFICATE_PASSWORD:-}${MACOS_SIGNING_IDENTITY:-}${MACOS_PROVISIONING_PROFILE:-}" ]]; then
  : "${MACOS_CERTIFICATE:?Missing signing certificate}"
  : "${MACOS_CERTIFICATE_PASSWORD:?Missing certificate password}"
  password=$(openssl rand -hex 32)
  security create-keychain -p "$password" "$keychain"
  security set-keychain-settings -lut 7200 "$keychain"
  security unlock-keychain -p "$password" "$keychain"
  printf '%s' "$MACOS_CERTIFICATE" | base64 -D > "$work/signing.p12"
  security import "$work/signing.p12" -k "$keychain" -P "$MACOS_CERTIFICATE_PASSWORD" -T /usr/bin/codesign
  security set-key-partition-list -S apple-tool:,apple:,codesign: -s -k "$password" "$keychain" >/dev/null
  identity=${MACOS_SIGNING_IDENTITY:-$(security find-identity -p codesigning "$keychain" | awk '/^ *1\)/ { print $2; exit }')}
  sign=(--force --keychain "$keychain" --sign "${identity:?No signing identity in certificate}")
  if [[ -n "${MACOS_PROVISIONING_PROFILE:-}" ]]; then
    printf '%s' "$MACOS_PROVISIONING_PROFILE" | base64 -D > "$app/Contents/embedded.provisionprofile"
  fi
  if "$notarize"; then
    sign+=(--timestamp --options runtime)
  else
    sign+=(--timestamp=none)
  fi
else
  echo "No certificate configured. Using ad-hoc signing."
fi

codesign "${sign[@]}" "$app"
codesign --verify --strict --deep "$app"
hdiutil create -volname Specter -srcfolder "$work/disk" -format UDZO "$dmg"

if "$notarize"; then
  codesign "${sign[@]}" "$dmg"
  printf '%s\n' "$APPLE_NOTARIZATION_KEY" > "$work/key.p8"
  xcrun notarytool submit "$dmg" --wait --key "$work/key.p8" --key-id "$APPLE_NOTARIZATION_KEY_ID" \
    --issuer "$APPLE_NOTARIZATION_ISSUER_ID" --team-id "$APPLE_NOTARIZATION_TEAM"
  xcrun stapler staple "$dmg"
  xcrun stapler validate "$dmg"
fi
hdiutil verify "$dmg"
