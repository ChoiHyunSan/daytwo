#!/usr/bin/env bash
set -euo pipefail

platform=${1:-}
case "$platform" in
  android)
    if [[ -z "${JAVA_HOME:-}" && -d "/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home" ]]; then
      export JAVA_HOME="/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home"
      export PATH="$JAVA_HOME/bin:$PATH"
    fi
    if [[ -z "${ANDROID_HOME:-}" && -d "$HOME/Library/Android/sdk" ]]; then
      export ANDROID_HOME="$HOME/Library/Android/sdk"
    fi
    command -v java >/dev/null
    ;;
  ios) xcodebuild -version; command -v pod >/dev/null ;;
  *) echo "Usage: scripts/build-demo.sh android|ios" >&2; exit 2 ;;
esac

root="$(cd "$(dirname "$0")/.." && pwd)"
stage="$(mktemp -d "${TMPDIR:-/tmp}/daytwo-demo-$platform.XXXXXX")"
artifacts="$root/artifacts/demo"
trap 'rm -rf "$stage"' EXIT

rsync -a --exclude='/.git' --exclude='/.agents' --exclude='/.codex' --exclude='/node_modules' \
  --exclude='/artifacts' --exclude='/android' --exclude='/ios' --exclude='/dist' --exclude='/coverage' \
  --exclude='/design' --exclude='/.expo' --exclude='/.env*' "$root/" "$stage/"
if [[ "$(uname -s)" == Darwin ]]; then
  cp -cR "$root/node_modules" "$stage/node_modules"
else
  cp -a "$root/node_modules" "$stage/node_modules"
fi
cd "$stage"
export EXPO_PUBLIC_APP_VARIANT=demo EXPO_NO_TELEMETRY=1 CI=1
./node_modules/.bin/expo prebuild --platform "$platform" --no-install
mkdir -p "$artifacts"

if [[ "$platform" == android ]]; then
  abis=${DAYTWO_ANDROID_ABIS:-arm64-v8a}
  node -e '
    const fs = require("fs");
    const file = "android/gradle.properties";
    const updates = {
      "org.gradle.jvmargs": "-Xmx4096m -XX:MaxMetaspaceSize=1024m",
      "org.gradle.caching": "true",
      "org.gradle.parallel": "true",
      "org.gradle.configureondemand": "true",
      "android.enableMinifyInReleaseBuilds": "true",
      "android.enableShrinkResourcesInReleaseBuilds": "true",
      "android.enablePngCrunchInReleaseBuilds": "true",
      "android.enableBundleCompression": "true",
      "expo.useLegacyPackaging": "true",
      "expo.gif.enabled": "false",
    };
    const lines = fs.readFileSync(file, "utf8").split(/\r?\n/);
    const seen = new Set();
    const next = lines.map((line) => {
      const m = line.match(/^([A-Za-z0-9_.-]+)=/);
      if (m && Object.prototype.hasOwnProperty.call(updates, m[1])) {
        seen.add(m[1]);
        return `${m[1]}=${updates[m[1]]}`;
      }
      return line;
    });
    for (const [k, v] of Object.entries(updates)) {
      if (!seen.has(k)) next.push(`${k}=${v}`);
    }
    fs.writeFileSync(file, next.join("\n") + "\n");
  '
  gradle_args=(
    --no-daemon
    --build-cache
    --parallel
    "-PreactNativeArchitectures=$abis"
    -x lintVitalAnalyzeRelease
    -x lintVitalReportRelease
    -x lintVitalRelease
  )
  if [[ -n "${DAYTWO_KEYSTORE_PATH:-}" && -f "${DAYTWO_KEYSTORE_PATH}" ]]; then
    : "${DAYTWO_KEYSTORE_PASSWORD:?DAYTWO_KEYSTORE_PASSWORD is required when DAYTWO_KEYSTORE_PATH is set}"
    : "${DAYTWO_KEY_ALIAS:?DAYTWO_KEY_ALIAS is required when DAYTWO_KEYSTORE_PATH is set}"
    : "${DAYTWO_KEY_PASSWORD:?DAYTWO_KEY_PASSWORD is required when DAYTWO_KEYSTORE_PATH is set}"
    gradle_args+=(
      "-PDAYTWO_UPLOAD_STORE_FILE=${DAYTWO_KEYSTORE_PATH}"
      "-PDAYTWO_UPLOAD_STORE_PASSWORD=${DAYTWO_KEYSTORE_PASSWORD}"
      "-PDAYTWO_UPLOAD_KEY_ALIAS=${DAYTWO_KEY_ALIAS}"
      "-PDAYTWO_UPLOAD_KEY_PASSWORD=${DAYTWO_KEY_PASSWORD}"
    )
  fi
  (cd android && ./gradlew "${gradle_args[@]}" :app:assembleRelease)
  mkdir -p "$artifacts/android"
  cp android/app/build/outputs/apk/release/app-release.apk "$stage/daytwo-demo.apk"
  zip -9 -q -j "$stage/daytwo-demo.apk.zip" "$stage/daytwo-demo.apk"
  unzip -tq "$stage/daytwo-demo.apk.zip"
  cp "$stage/daytwo-demo.apk.zip" "$artifacts/android/daytwo-demo.apk.zip.new"
  mv "$artifacts/android/daytwo-demo.apk.zip.new" "$artifacts/android/daytwo-demo.apk.zip"
  printf '%s\n' "$artifacts/android/daytwo-demo.apk.zip"
else
  (cd ios && pod install)
  workspace="$(find ios -maxdepth 1 -name '*.xcworkspace' -print -quit)"
  scheme="$(basename "$workspace" .xcworkspace)"
  architectures="${DAYTWO_IOS_SIMULATOR_ARCHS:-$(uname -m)}"
  xcodebuild -workspace "$workspace" -scheme "$scheme" -configuration Release \
    -destination 'generic/platform=iOS Simulator' -sdk iphonesimulator \
    -derivedDataPath "$stage/build" "ARCHS=$architectures" CODE_SIGNING_ALLOWED=NO build
  bundle="$(find "$stage/build/Build/Products/Release-iphonesimulator" -maxdepth 1 -name '*.app' -print -quit)"
  ditto -c -k --keepParent "$bundle" "$artifacts/daytwo-demo-ios-simulator.zip"
  printf '%s\n' "$artifacts/daytwo-demo-ios-simulator.zip"
fi
