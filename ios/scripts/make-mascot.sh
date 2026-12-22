#!/usr/bin/env bash
# Renders docs/mascot.svg into the app's Mascot image set (@2x and @3x PNGs),
# so the website and the iPhone app show the same drawing.
# Usage: bash ios/scripts/make-mascot.sh   (needs Google Chrome)
set -euo pipefail
root="$(cd "$(dirname "$0")/../.." && pwd)"
chrome="${CHROME_PATH:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
out="$root/ios/WorkoutCoach/Assets.xcassets/Mascot.imageset"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$out"
for scale in 2 3; do
  w=$((340 * scale)); h=$((250 * scale))
  printf '<html><body style="margin:0;background:transparent"><img src="file://%s" width="%d" height="%d"></body></html>' \
    "$root/docs/mascot.svg" "$w" "$h" > "$tmp/page.html"
  "$chrome" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
    --default-background-color=00000000 --allow-file-access-from-files \
    --window-size="$w,$h" --screenshot="$out/mascot@${scale}x.png" "file://$tmp/page.html" >/dev/null 2>&1
done
cat > "$out/Contents.json" <<'JSON'
{
  "images" : [
    { "filename" : "mascot@2x.png", "idiom" : "universal", "scale" : "2x" },
    { "filename" : "mascot@3x.png", "idiom" : "universal", "scale" : "3x" }
  ],
  "info" : { "author" : "xcode", "version" : 1 }
}
JSON
echo "Wrote $out"
