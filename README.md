# Trace 描红

A tablet-first app for practising Chinese handwriting: trace characters through paper in Paper mode, or write them stroke by stroke with scoring. See [PLAN.md](PLAN.md) for the design.

## Quick start: Expo Go on an iPad or iPhone

Try the app on a real device without Xcode, a simulator, or a native build. This branch uses Expo SDK 58, so install a matching version of [Expo Go](https://expo.dev/go) on your iPad or iPhone.

**First time on your Mac:** From the project folder on the `build-from-plan` branch, run the following. You need Node.js and npm (developed with Node 22) and Python 3 (developed with 3.13).

```bash
npm install
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r tools/data/requirements.txt
npm run data
```

The data command generates `assets/data/hanzi.sqlite` (about 50 MB) and `assets/data/hanzi.version.json`. Neither is needed from Git, but both must exist before bundling. Re-run the data command if the data sources or packages change.

**Launch on your device:**

1. On your Mac, run `npx expo login` once. Sign in to Expo Go on your iPad or iPhone with the same Expo account.
2. Put your Mac and device on the same Wi-Fi network, then run:

   ```bash
   EXPO_NO_REDIRECT_PAGE=1 EXPO_NO_DEV_MENU=1 npx expo start --go
   ```

3. Scan the terminal QR code with the iPad or iPhone **Camera** app. Tap the banner to open Trace in Expo Go. Keep the terminal running while you try the app; the first load can take longer because of the character database.

After the first-time setup, just rerun the command above. Plain `npm start` targets a development build because this project includes `expo-dev-client`. `--go` selects Expo Go, and `EXPO_NO_REDIRECT_PAGE=1` makes the QR code open Expo Go directly instead of handing off through Safari. `EXPO_NO_DEV_MENU=1` hides Expo Go’s floating developer tools button so it cannot cover Trace’s controls; it does not change the app’s native layout.

**If Safari says `Must specify "expo-platform"`:** The iPad reached Metro, but Safari did not identify the platform. Add `?platform=ios` to the end of the full QR URL (`&platform=ios` if it already has a query), then open it in Expo Go. You can also look for the running project under **Projects** in Expo Go while signed in to the same Expo account. See the [Expo issue about this iPad error](https://github.com/expo/expo/issues/34107).

**If it does not open:** Check that Expo Go has **Local Network** permission in iOS Settings. If the network still blocks the connection, stop Metro and run `EXPO_NO_REDIRECT_PAGE=1 EXPO_NO_DEV_MENU=1 npx expo start --go --tunnel`, then scan the new QR code. If Expo Go reports an SDK mismatch, use a matching client if one is available for your device, or use the development build below. See [Expo’s connection troubleshooting guide](https://docs.expo.dev/troubleshooting/development-server-connection/).

Expo Go is for trying the app and Paper mode on a real screen. It uses Expo Go’s own icon and splash screen and does not apply the app’s native full-screen iPad setting. Use a development build to check those settings, or a standalone build for a true offline launch test.

## Development builds and simulators

For an iOS development build, use a Mac with Xcode. For Android, use Android Studio and the Android SDK. Run the first-time data setup above before building.

```bash
npm run ios        # builds the native iOS app, installs it on a simulator and starts Metro
npm run android    # the same for Android
```

The first run generates the `ios/` and `android/` folders, which are not committed. After that, if only JavaScript has changed, `npm start` is enough to serve it to the installed build. To pick a simulator or a connected iPad, run `npx expo run:ios --device`.

## Check your work

```bash
npm test             # Jest: core logic and the stroke matcher fixtures
npm run test:data    # pytest: the data pipeline
npm run typecheck    # tsc --noEmit
npm run lint         # ESLint
npm run format       # Prettier on src/
```

End-to-end flows use [Maestro](https://maestro.mobile.dev). With a development build installed on a simulator:

```bash
maestro test .maestro/walk-all-paths.yaml
```

## Other scripts

- `python3 tools/fixtures/make_stroke_fixtures.py` regenerates the stroke matcher fixtures from `hanzi.sqlite`. They're synthetic stand-ins until real strokes are recorded: development builds log each stroke in Writing mode to the Metro console.
- `python3 tools/art/make_placeholders.py` redraws the placeholder art. It needs Pillow (`pip install pillow`). See `assets/art/MANIFEST.md` for swapping in the final art.

## Building with EAS

`package.json` has an `eas-build-post-install` hook that installs the Python requirements and runs the data pipeline on the build server, so `hanzi.sqlite` doesn't need to be committed. There's no `eas.json` yet: run `npx eas-cli@latest build:configure` to create one.

## Data sources and licenses

See [tools/data/SOURCES.md](tools/data/SOURCES.md). The app shows every required notice on its Acknowledgements screen.
