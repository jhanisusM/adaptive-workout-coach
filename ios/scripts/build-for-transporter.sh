#!/bin/bash
# Builds WorkoutCoach.ipa for upload to App Store Connect with Transporter.
#
#   bash ios/scripts/build-for-transporter.sh TEAM_ID
#
# TEAM_ID is the 10-character Team ID from developer.apple.com > Membership.
# Xcode must be signed in to that team (Xcode > Settings > Accounts); the
# signing certificate and profile are created automatically. Each run gets
# a new build number (the date and time), which App Store Connect requires.
# The app record for the bundle id must already exist in App Store Connect.
set -euo pipefail

TEAM_ID="${1:-${TEAM_ID:-}}"
if [[ ! "$TEAM_ID" =~ ^[A-Z0-9]{10}$ ]]; then
  echo "usage: $0 TEAM_ID   (10 characters, from developer.apple.com > Membership)" >&2
  exit 2
fi

IOS_DIR="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$IOS_DIR/build"
ARCHIVE="$OUT/WorkoutCoach.xcarchive"
BUILD_NUMBER="$(date +%Y%m%d%H%M)"
mkdir -p "$OUT"

cat > "$OUT/ExportOptions.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>method</key><string>app-store-connect</string>
  <key>destination</key><string>export</string>
  <key>teamID</key><string>$TEAM_ID</string>
  <key>signingStyle</key><string>automatic</string>
  <key>uploadSymbols</key><true/>
</dict>
</plist>
PLIST

echo "Archiving build $BUILD_NUMBER for team $TEAM_ID..."
xcodebuild -project "$IOS_DIR/WorkoutCoach.xcodeproj" -scheme WorkoutCoach \
  -configuration Release -destination 'generic/platform=iOS' \
  -archivePath "$ARCHIVE" -allowProvisioningUpdates \
  DEVELOPMENT_TEAM="$TEAM_ID" CURRENT_PROJECT_VERSION="$BUILD_NUMBER" \
  archive

echo "Exporting the .ipa..."
rm -f "$OUT/WorkoutCoach.ipa"
xcodebuild -exportArchive -archivePath "$ARCHIVE" \
  -exportOptionsPlist "$OUT/ExportOptions.plist" -exportPath "$OUT" \
  -allowProvisioningUpdates

echo
echo "Ready: $OUT/WorkoutCoach.ipa (build $BUILD_NUMBER)"
echo "Open Transporter, sign in, drag that file in, and press Deliver."
