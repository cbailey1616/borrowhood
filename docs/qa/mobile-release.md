# Borrowhood mobile release checks

Copy this page for each release. Record **Pass**, **Fail**, or **Pending** separately for each platform. Keep untested or blocked checks pending. Link failures to steps, expected and actual results, and redacted evidence. Repeat affected checks when a build or backend changes.

## Start a pair

Run [Paired test builds](../../.github/workflows/testflight.yml) once on the chosen commit with both numbers set to `auto`, or push a fresh `testflight-release/<iOS build number>` branch from that commit. To specify both numbers, use `testflight-release/<iOS build number>-<Android version code>`. Use one trigger per release. The workflow checks both histories, prepares the version files once, then starts two signed Expo builds. It also renders both store galleries. Ordinary merges and artwork checks never start signed builds.

TestFlight submission waits for the iOS archive audit and both signed builds to pass. The Android job produces a signed Play bundle and leaves all tracks unchanged. A failed job leaves the pair incomplete. Review the other jobs before retrying so a successful build or submission is never repeated by mistake. Use **Re-run failed jobs** for a failed capture, or rerun [Store artwork and device captures](../../.github/workflows/store-artwork.yml) on the same commit.

The initial pairs are iOS 322 with Android 12 and iOS 323 with Android 13. The second pair includes the new Friends screen. The next pair, iOS 324 and Android 14, adds Other contacts and explicit search. Wait for Android 12 to clear U.S. open testing review before starting that pair.

## Match the builds

| Record | iOS | Android |
| --- | --- | --- |
| Git commit and EAS build link | Pending | Pending |
| App version and native build number from Profile | Pending | Pending |
| Device model, OS, date and tester | Pending | Pending |
| Installed from TestFlight or the intended Google Play track | Pending | Pending |

Use the same app source for both builds. If commits differ, compare the mobile trees and record each difference. Check screens, bundled assets, dependencies, feature flags, native configuration and backend compatibility. Record the deployed API revision. Build numbers advance independently.

[Borrowhood checks](../../.github/workflows/deploy.yml) runs the full mobile Jest suite once and exports production JavaScript for iOS and Android. Verify both export steps and the server checks for the candidate commit. Paired test builds runs these checks before signing. An Android build started separately in Expo needs its own check of the commit and CI result. Record native build, store processing and device results separately.

## Review the store artwork

Use the matching run’s `borrowhood-app-store-promotional` and `borrowhood-play-store-promotional` artifacts. Each includes a contact sheet and a manifest linked to the source screens. Check 15 native scenes on each device and compare the first eight promotional pages in order. Apple adds Ideas and Plans. Check the hat logo, colors, photos, text legibility, safe areas and current UI. Review the Play feature graphic, store icons, descriptions, privacy links and contact information separately. Keep the upload and release decisions separate from generating these files.

| Gallery | Generated and checked | Visual review | Confirmed in store console |
| --- | --- | --- | --- |
| iPhone and iPad | Pending | Pending | Pending |
| Android phone, 7-inch and 10-inch tablets | Pending | Pending | Pending |

## Device checks

Use two controlled non-admin test accounts on separate phones. Start with no friendship or shared neighborhood. Use a test address book with synthetic contacts. Release builds use the live service, so keep posts, exchanges and messages within the test group. Use an isolated backend for destructive or simulated failure cases. Repeat the cross-device checks with each platform initiating.

| Check | Expected result | iOS | Android |
| --- | --- | --- | --- |
| Fresh install and update | Cold launch works. Updating the previous build keeps the signed-in account and an existing listing draft. Profile shows the intended build. | Pending | Pending |
| Sign up and sign in | Email code, sign-out and sign-in work. Skipping the optional phone number and denying location allow manual town selection. Try Google sign-in on both phones and Apple where offered on iOS. | Pending | Pending |
| Find a new member | Open Profile → Friends. Search by full signup name, public name, initial and complete email. Test mixed case and extra spaces. Type ahead, tap Search and use the keyboard search key. Each result appears once with its public name. Contact access stays off. | Pending | Pending |
| Search recovery | Change or clear a search before it finishes. Old results stay gone. Try offline, reconnect and retry. An error and zero matches have different messages. | Pending | Pending |
| Contacts | Choose From contacts. Deny access and try name or email search. Allow access in Settings, then return. On iOS, also grant only selected contacts. Check a nickname, a secondary number and a duplicate entry. Both saved and public names find the same match in the contacts filter. Other contacts includes saved names without a phone match. Search opens a blank directory field and sends no saved label automatically. Check that no Invite action appears. A missing phone number still allows email search. | Pending | Pending |
| QR code | Open My QR code. Scan with the other phone’s camera with Borrowhood closed and again while open. Follow Open Borrowhood if the browser appears. The correct profile opens without sending a request. | Pending | Pending |
| Friend request | Tap Add friend once. Request sent persists after reopening. The recipient sees the request in Requests, can decline and can accept a fresh request. Accepted friends appear first in searches and only once. | Pending | Pending |
| Home and My items | Pull to refresh at the top. The feed returns to the top. Check photos, fallback avatars, prices and units, free labels, Wanted artwork and tab icons. Horizontal swipes and filters work without opening an unrelated post. | Pending | Pending |
| Posts and drafts | Close a blank form and confirm no new draft. Add a title, leave, reopen and use Continue draft. Check photo selection, audience and current local dates on a Wanted post. Verify only the intended test account sees the shared item. | Pending | Pending |
| Neighborhoods | Join a test neighborhood. Switch groups and check the selected announcement, chat and items. Only authorized organizers see Manage neighborhood. | Pending | Pending |
| Exchanges and messages | Request a test item, approve, confirm pickup and return. Verify both sides in Your exchanges. Check public replies and private messages separately. A push notification opens the right conversation after a cold launch. | Pending | Pending |
| Layout and navigation | Check large text, keyboard, safe areas, back navigation and small screens. Try Android system Back and iOS swipe-back where supported. Record separate tablet results when testing tablet layouts. | Pending | Pending |
| Removal and blocks | Use the friend’s menu, cancel once, then confirm Remove friend. Check both lists. Block in each direction in turn. Search and contact matching must hide the blocked pair. Restore the test accounts afterward. | Pending | Pending |

The existing Maestro friend flow expects immediate acceptance and an unseeded Alice account. Use the two-phone check above until the fixtures support current email verification and a second account accepting the request.

## Verify distribution

Check the exact build is installable by its intended testers. For TestFlight, verify the build and tester group. For U.S. Google Play open testing, confirm the active track, United States targeting and the exact version code available to open testers in Releases overview. Open the opt-in link without joining. Record the link and status separately from the upload and review status.
