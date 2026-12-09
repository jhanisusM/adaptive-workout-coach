# Workout Coach for iPhone

A native SwiftUI app. Its workout rules are not copied into Swift: at build
time the "Copy shared web code" phase puts `docs/program.js` and
`docs/app.js` into the app, and `CoachCore` runs them in JavaScriptCore. A
new move, demo video, or rule in `docs/` reaches the site and the app
together. `bridge.js` is the thin glue.

The start screen is just Start and this week. A workout shows a clock that
keeps running (worked out from the saved start time, so it counts while the
app is closed), the cycle count, a +1 Cycle button, and today's 5 moves,
each with a short demo.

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
- **TestFlight with Transporter:**
  1. Xcode > Settings > Accounts: sign in with an Apple ID on the team
     (Admin or App Manager role).
  2. App Store Connect > Apps > + New App: platform iOS, bundle id
     `io.github.jhanisusm.WorkoutCoach` (register it first under
     Certificates, Identifiers & Profiles if it is not offered).
  3. Build the upload file:

     ```bash
     bash ios/scripts/build-for-transporter.sh TEAM_ID
     ```

     It archives a Release build with a fresh build number and writes
     `ios/build/WorkoutCoach.ipa`.
  4. Open Transporter, sign in, drag in `WorkoutCoach.ipa`, press Deliver.
  5. After Apple processes it (10 to 30 minutes), App Store Connect >
     TestFlight: add yourself as an internal tester, then install from the
     TestFlight app on the iPhone.

The app icon is drawn by `ios/scripts/make-icon.swift`
(`cd ios && swift scripts/make-icon.swift`).
