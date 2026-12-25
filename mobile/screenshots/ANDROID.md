# Android store screenshot review

Run **Play Store screenshots** on the release commit or call
`.github/workflows/play-store-screenshots.yml` from a workflow in this repository.
It needs read access to repository contents and an Ubuntu runner with KVM. No
Google account, Play credentials or production signing keys are used.

The **borrowhood-play-store-screenshots** artifact contains the same 15 scenes
per device as the Apple capture. Both drivers read `store-scenes.json`. The
source commit and image hashes are recorded in `capture-manifest.json`.

| Folder | Native portrait resolution | Density |
| --- | --- | --- |
| phone | 1080 × 1920 | 420 dpi |
| tablet7 | 1200 × 1920 | 320 dpi |
| tablet10 | 1600 × 2560 | 300 dpi |

The job prepares sample photos before building. It uses the existing fictional
profiles, API and message data with a temporary Android package called
`com.borrowhood.capture`. The APK has Internet permission removed. Each fresh
emulator opens that same APK for every scene using a capture-only launch URI.

Before selecting images, compare the commit with the intended release, check
all three layouts for safe areas and clipped labels, verify the listing photos
and portraits loaded, and check that dialogs or loading states do not obscure
the screen. Select the best frames for each device class. The workflow also
saves the eight coordinated pages per device in `borrowhood-play-store-promotional`.
Run **Store artwork and device captures** to compare both stores. These jobs
never submit images or binaries to a store.
