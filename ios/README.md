# Workout Coach for iPhone

A native SwiftUI app. Its workout rules are not copied into Swift: at build
time the "Copy shared web code" phase puts `docs/session-engine.js`,
`docs/program.js`, and `docs/app.js` into the app, and `CoachCore` runs
them in JavaScriptCore. A new move, video, or rule in `docs/` reaches the
site and the app together. `bridge.js` is the thin glue; `url-shim.js`
adds the `URL` class JavaScriptCore lacks.

Progress is kept on the phone in UserDefaults, in the same format the
site uses. No accounts, no tracking.

## Build and test

Needs Xcode 16 or newer (the project uses folder-synced groups). iOS 17+.

```bash
cd ios
xcodebuild -project WorkoutCoach.xcodeproj -scheme WorkoutCoach -destination 'platform=iOS Simulator,name=iPhone 17' test
```

Or open `ios/WorkoutCoach.xcodeproj` and press Run.

## Put it on a phone

- **Your own iPhone, quickest:** plug it in, pick it as the run
  destination in Xcode, set your team under Signing & Capabilities, and
  press Run. With a free Apple account the install lasts 7 days.
- **TestFlight:** needs the Apple Developer Program, an app record in App
  Store Connect with the bundle id `io.github.jhanisusM.WorkoutCoach` (change
  it under Signing if you want another), and an app icon. Then Product >
  Archive, and either Distribute App > App Store Connect from Xcode, or
  export the `.ipa` and upload it with Transporter. The build shows up in
  TestFlight after Apple processes it.
