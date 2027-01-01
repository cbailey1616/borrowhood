# Borrowhood mobile release checks

Copy this page for each release. Record **Pass**, **Fail**, or **Pending** separately for each platform. Keep untested or blocked checks pending. Link failures to steps, expected and actual results, and redacted evidence. Repeat affected checks when a build or backend changes.

## Start a pair

Before starting or retrying, confirm the U.S. open-testing track is configured and check **Publishing overview** in Play Console. Stop if there are unrelated drafts ready to send, pending changes, or a review in progress. Keep the console free of edits until submission finishes. [Google includes other ready changes when an API edit is committed](https://developers.google.com/android-publisher/concurrency-considerations). The workflow refuses to cancel an active review.

Run [Paired test builds](../../.github/workflows/testflight.yml) once on main with both numbers set to `auto`, or push a fresh `testflight-release/<iOS build number>` branch from that commit. To specify both numbers, use `testflight-release/<iOS build number>-<Android version code>`. Use one trigger per release. The workflow checks both histories, prepares the version files once, then starts two signed Expo builds. It also verifies both store galleries, reusing earlier actual captures only when the complete visual-input tree and retained original capture/parity proof match. Ordinary merges and artwork checks never start signed builds.

Before signing, the workflow verifies Play access, U.S. targeting and the prior test release. Both signed builds, the iOS archive audit and both galleries must pass. It then downloads the verified Android bundle into a temporary runner directory and submits it to open testing. TestFlight submission follows once Google accepts the submission. Each store controls its own review timing. A failed job leaves the pair incomplete. Review the other jobs before retrying so a successful build or submission is never repeated by mistake. Do not blindly retry a cancelled capture or a partially completed release. A standalone [store artwork check](../../.github/workflows/store-artwork.yml) can diagnose capture failures or force fresh galleries without resuming a submission.

The initial pairs are iOS 322 with Android 12 and iOS 323 with Android 13. The second pair includes the new Friends screen. The next pair, iOS 324 and Android 14, adds Other contacts and explicit search. To make 14 the first U.S. open-test release, remove version 12 from review in Publishing overview and discard only its release, then verify there is no other pending review or unsent change. Use the exact `testflight-release/324-14` branch from the reviewed commit: it requires an empty beta track before signing and again before submission. It will stop rather than replace an approved release, cancel a review, or affect another track. If 12 has already been published, stop and reassess instead of treating 14 as the first release. Later paired builds retain the normal previous-release check.

## Verify automatic Play submission

Use a dedicated service account with access only to Borrowhood in Play Console. Grant app information read access and testing release rights. Keep production, financial data, administration and tester management disabled. The Google Cloud identity provider must restrict GitHub tokens to this repository, owner and the paired workflow on authorized refs. The repository variables `PLAY_IDENTITY_PROVIDER` and `PLAY_TEST_SERVICE_ACCOUNT` contain the full provider resource name and service account email. Each Play job requests a short-lived token. Keep JSON keys, tokens and signed download links out of Git and job logs.

Pushing a new `play-access-check/<name>` branch from the reviewed workflow runs a read-only open-track request. It never builds, uploads or submits. If the check fails, inspect permissions before starting a pair. When Google requires manual review or another edit is pending, check Publishing overview before retrying. Leave unrelated changes and production releases untouched.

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

Use the artwork gate’s recorded source run, actual capture commit and digest-linked `borrowhood-app-store-promotional` and `borrowhood-play-store-promotional` artifacts. A reused result is not a new screenshot: it requires an ancestor with the same complete tracked visual-input tree (including native files, source, assets, dependencies, fixtures and capture/parity code), unchanged file modes, successful actual Apple/Google capture and parity jobs, and retained native, promotional and UI-review artifacts. Only a small explicit list of release-only orchestration paths is excluded; unknown changes, missing or expired evidence, or a manually forced refresh require fresh galleries. Record both source and candidate commits, and inspect the source galleries. Native validation, automated tests, signing and store submission checks remain separate. Each includes a contact sheet and a manifest linked to the source screens. Check 15 native scenes on each device and compare the first eight promotional pages in order. Apple adds Ideas and Plans. Check the hat logo, colors, photos, text legibility, safe areas and current UI. Review the Play feature graphic, store icons, descriptions, privacy links and contact information separately. Keep the upload and release decisions separate from generating these files.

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
