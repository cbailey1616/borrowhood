#!/bin/bash
# Capture the active screen after each simulated display handoff. The inactive
# display can return an all-black PNG even when simctl reports success.
set -euo pipefail
app=$1
output=$2
hinge=$3
mkdir -p "$output"
udid=$(xcrun simctl create 'Borrowhood Duo' 'iPhone Duo' com.apple.CoreSimulator.SimRuntime.iOS-27-1)
export HINGE_DEVICE=$udid
cleanup() {
  xcrun simctl shutdown "$udid" || true
  xcrun simctl delete "$udid" || true
}
trap cleanup EXIT
xcrun simctl bootstatus "$udid" -b
xcrun simctl ui "$udid" appearance light
xcrun simctl install "$udid" "$app"
git rev-parse HEAD > "$output/commit.txt"
capture_home() {
  local file="$output/$1.png"
  sleep 5
  xcrun simctl status_bar "$udid" override --time '9:41' --dataNetwork wifi --wifiMode active --wifiBars 3 --cellularMode active --cellularBars 4 --batteryState discharging --batteryLevel 100 || true
  xcrun simctl launch --terminate-running-process "$udid" com.borrowhood.app -BorrowhoodCaptureScreen home
  sleep 20
  "$hinge" posture
  "$hinge" screenshot "$file"
  sips -g pixelWidth -g pixelHeight "$file"
}
capture_home outer
"$hinge" -t 20 open
capture_home inner
"$hinge" rotate right
capture_home inner-rotated
