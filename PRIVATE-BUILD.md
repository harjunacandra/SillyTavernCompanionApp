# Companion Private Android build

This fork uses its own Android application ID, `de.tiretask.stcompanion.privateclient`.
Updates are installed from locally signed builds. The upstream self-update feed is disabled for this ID.

Open **Pair manually**, enter the full HTTPS address of the SillyTavern server, and enter the same account handle and password used in the browser. The app signs in to the SillyTavern session API and verifies the server before saving the connection. It uses the device's secure store for credentials and restores the session when reconnecting from the saved server list.

## Build from source

Use Node.js 22, pnpm 10.23.0, JDK 21, and the Android SDK versions specified by the React Native Gradle version catalog. Set `ANDROID_HOME` and `JAVA_HOME`. From the repository root:

```sh
pnpm install --frozen-lockfile
pnpm -r typecheck
pnpm -r test
pnpm --filter mobile exec expo prebuild --platform android --no-install
cd apps/mobile/android
./gradlew :app:assembleRelease -x :app:lintVitalRelease -x :app:lintVitalAnalyzeRelease
```

The APK is under `apps/mobile/android/app/build/outputs/apk/release/`. For repeatable upgrades, use the same private signing key with the `STC_UPLOAD_*` signing options in the project's build configuration. Keep the key and its password outside the source tree.
