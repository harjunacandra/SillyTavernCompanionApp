#!/usr/bin/env bash
# Build the private Android APK signed with the app's own release key.
#
# The private build must keep the release key forever: Android refuses to update an installed
# app whose signing certificate changed. Release signing flows through `plugins/withReleaseSigning`
# (android/ is prebuild output), which reads STC_UPLOAD_* from the environment.
#
# The key material lives outside the repository:
#   $STC_SIGNING_DIR/private.p12   PKCS#12 keystore (default: ~/.local/share/st-companion-signing)
#   $STC_SIGNING_DIR/password      keystore + key password, one line
set -euo pipefail

SIGN_DIR="${STC_SIGNING_DIR:-$HOME/.local/share/st-companion-signing}"
ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
JAVA_HOME="${JAVA_HOME:-/usr/local/opt/openjdk}"

if [[ ! -f "$SIGN_DIR/private.p12" || ! -f "$SIGN_DIR/password" ]]; then
  echo "signing key not found in $SIGN_DIR" >&2
  exit 1
fi

export ANDROID_HOME JAVA_HOME
export STC_UPLOAD_STORE_FILE="$SIGN_DIR/private.p12"
export STC_UPLOAD_STORE_PASSWORD="$(tr -d '\r\n' < "$SIGN_DIR/password")"
export STC_UPLOAD_KEY_ALIAS="${STC_UPLOAD_KEY_ALIAS:-st-companion-private}"
export STC_UPLOAD_KEY_PASSWORD="${STC_UPLOAD_KEY_PASSWORD:-$STC_UPLOAD_STORE_PASSWORD}"

cd "$(dirname "$0")/../apps/mobile/android"
./gradlew :app:assembleRelease -x :app:lintVitalRelease -x :app:lintVitalAnalyzeRelease "$@"
