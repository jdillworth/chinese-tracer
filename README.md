# Trace 描红

A tablet-first app for practising Chinese handwriting: trace characters through paper in Paper mode, or write them stroke by stroke with scoring. See [PLAN.md](PLAN.md) for the design.

Built with Expo (SDK 58), React Native, Skia and expo-sqlite. Every native module it uses is included in Expo Go, so you can try it there without building anything. A development build is needed to see the real app name, icon and full-screen iPad settings, and for release.

## What you need

- Node.js and npm (this was built with Node 22)
- Python 3 (built with 3.13), for the data pipeline
- iOS: a Mac with Xcode and an iPad or iPhone simulator
- Android: Android Studio with the Android SDK and an emulator
- Or, to skip Xcode and Android Studio: the Expo Go app for SDK 58 on an iPad, iPhone or Android device

## Set up

```bash
npm install

# The data pipeline needs OpenCC and pytest. A virtual environment keeps them out of your system Python.
python3 -m venv .venv
source .venv/bin/activate
pip install -r tools/data/requirements.txt

# Build assets/data/hanzi.sqlite (about 50 MB, not committed) from the npm data packages and tools/data/sources/
npm run data
```

Run `npm run data` again whenever `tools/data/` or the data packages change. The app needs `assets/data/hanzi.sqlite` and `assets/data/hanzi.version.json` to bundle.

## Run the app

### In Expo Go

Do the setup above first, including `npm run data`. Then:

```bash
npx expo start --go
```

Open Expo Go on your device and scan the QR code that appears (on iOS, scan it with the Camera app). The device and your computer need to be on the same Wi-Fi network. Press `i` or `a` in the terminal to open it on a simulator or emulator that has Expo Go installed.

The `--go` flag matters. The project includes `expo-dev-client`, so plain `npm start` serves to a development build instead of Expo Go.

Things that differ in Expo Go:

- Expo Go shows its own name, icon and splash screen, not the app's.
- The iPad settings from `app.json` (`requireFullScreen`) don't apply, so the app can open in Split View.
- On first launch the app copies the 50 MB character database from your computer over Wi-Fi, so the first screen takes a little longer to appear.
- Expo Go runs one SDK version at a time. If the store version has moved past SDK 58, use a development build instead.

### As a development build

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
