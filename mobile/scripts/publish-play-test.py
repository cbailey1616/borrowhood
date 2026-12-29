"""Send only Borrowhood's U.S. open test to Play using a short-lived OAuth token.

Use the androidpublisher scope and serialize this service identity's edits.
--check-access reads release state without opening an edit.
--inspect-edit reports only lifecycle, editable versions and safety checks, then discards its edit.
--check-only reads an isolated edit and discards it without uploading or committing.
--first-open-test permits version 14 only, after the earlier draft/review is discarded.
Check Publishing overview separately for non-release changes before starting.
A successful commit requests review. Only subsequent Play evidence establishes availability.
"""
import argparse
import hashlib
import http.client
import io
import json
import os
from pathlib import Path
import re
import sys
from urllib.parse import quote
import zipfile

PACKAGE = 'com.borrowhood.app'
TRACK = 'beta'
ROOT = '/androidpublisher/v3/applications/' + PACKAGE
MAX_VERSION = 2_100_000_000
STATES = {'DRAFT', 'NOT_SENT_FOR_REVIEW', 'IN_REVIEW', 'APPROVED_NOT_PUBLISHED',
          'NOT_APPROVED', 'PUBLISHED'}


class PlayError(Exception):
    """Only fixed, non-sensitive error codes are included in job output."""

    def __init__(self, reason, status=None):
        super().__init__(reason)
        self.status = status


def require(condition, reason):
    if not condition:
        raise PlayError(reason)


def request(method, route, data=None):
    token = os.environ.get('PLAY_ACCESS_TOKEN', '')
    require(token and not any(c.isspace() for c in token), 'missing_or_invalid_access_token')
    headers = {'Authorization': 'Bearer ' + token, 'Accept': 'application/json'}
    media = isinstance(data, bytes)
    if media:
        headers['Content-Type'] = 'application/octet-stream'
    elif data is not None:
        headers['Content-Type'] = 'application/json'
        data = json.dumps(data).encode()
    # A fixed HTTPS origin and no redirects keep Authorization on Google's API.
    path = ('/upload' if media else '') + ROOT + route
    connection = http.client.HTTPSConnection('androidpublisher.googleapis.com', timeout=240 if media else 60)
    commit = ':commit?' in route
    try:
        connection.request(method, path, body=data, headers=headers)
        response = connection.getresponse()
        if not 200 <= response.status < 300:
            # Never log Google error bodies, which can include caller or release data.
            if response.status in (401, 403):
                raise PlayError('play_access_denied', response.status)
            if commit:
                raise PlayError('commit_outcome_unknown' if response.status >= 500 else
                                'commit_blocked_check_existing_review', response.status)
            raise PlayError('play_request_failed', response.status)
        raw = response.read()
        if method == 'DELETE':
            return {}
        # When all releases are obsolete, this list endpoint can return HTTP 204.
        # Accept only a meaningfully empty release-list response; preflight also
        # independently cross-checks the edit's track and other tracks.
        if (method == 'GET' and re.fullmatch(r'/tracks/[^/]+/releases', route)
                and response.status == 204 and raw == b''):
            return {'releases': []}
        result = json.loads(raw)
        require(isinstance(result, dict), 'invalid_response')
        return result
    except (OSError, http.client.HTTPException, ValueError):
        raise PlayError('commit_outcome_unknown' if commit else 'play_connection_or_response_error') from None
    finally:
        connection.close()


def code(value):
    require(re.fullmatch(r'[1-9][0-9]{0,9}', str(value)) and int(value) <= MAX_VERSION,
            'invalid_version_code')
    return int(value)


def summaries(api, track=TRACK):
    # https://developers.google.com/android-publisher/api-ref/rest/v3/applications.tracks.releases/list
    result = api('GET', '/tracks/' + quote(track, safe=':') + '/releases')
    items = result.get('releases', [])
    require(not result.get('nextPageToken') and isinstance(items, list) and len(items) < 20,
            'uncertain_release_history')
    states = []
    for release in items:
        require(release.get('track') == track, 'wrong_track')
        prefix = 'RELEASE_LIFECYCLE_STATE_'
        raw = release.get('releaseLifecycleState', '')
        state = raw.removeprefix(prefix)
        require(raw.startswith(prefix) and state in STATES, 'unknown_review_state')
        versions = [code(a['versionCode']) for a in release.get('activeArtifacts', [])]
        states.append((state, versions))
    return states


def other_tracks(api, edit):
    # Play commits can send unrelated ready-to-review Console changes too.
    # https://developers.google.com/android-publisher/concurrency-considerations
    # This sees releases only. The API cannot certify a clean metadata queue.
    result = api('GET', edit + '/tracks')
    tracks = result.get('tracks')
    require(isinstance(tracks, list) and not result.get('nextPageToken'), 'incomplete_track_list')
    by_name = {}
    for item in tracks:
        name = item.get('track')
        require(isinstance(name, str) and name.strip() and name not in ('.', '..')
                and '/' not in name and name not in by_name, 'invalid_track_list')
        by_name[name] = item
    require({TRACK, 'production'} <= by_name.keys(), 'incomplete_track_list')

    snapshot = {}
    for name, item in by_name.items():
        if name == TRACK:
            continue
        # Read even empty tracks. An unsent release may not be serving yet.
        states = summaries(api, name)
        require(all(state == 'PUBLISHED' and versions for state, versions in states),
                'unresolved_other_track_release')
        releases = item.get('releases', [])
        require(isinstance(releases, list), 'invalid_track_releases')
        active = []
        for release in releases:
            status = release.get('status')
            versions = release.get('versionCodes')
            require(status in ('completed', 'inProgress', 'halted') and isinstance(versions, list)
                    and versions, 'unresolved_other_track_release')
            active.extend((code(v), status) for v in versions)
        require(sorted(v for v, _ in active) == sorted(v for _, versions in states for v in versions),
                'inconsistent_other_track_releases')
        snapshot[name] = sorted(active)
    return snapshot


def check_lifecycle(api, target, first_open_test=False):
    live = []
    existing = None
    for state, versions in summaries(api):
        require(len(versions) == 1, 'ambiguous_release')
        if state == 'PUBLISHED':
            live.extend(versions)
        elif versions == [target] and state in {'IN_REVIEW', 'APPROVED_NOT_PUBLISHED'} and not existing:
            existing = state
        else:
            raise PlayError('unresolved_open_test_release')
    if first_open_test:
        require(target == 14, 'first_open_test_requires_version_14')
        if live == [target] and not existing:
            return target, 'PUBLISHED'
        require(not live, 'first_open_test_requires_empty_track')
        return None, existing
    require(len(live) == 1, 'expected_one_published_release')
    if live[0] == target and not existing:
        return target, 'PUBLISHED'
    require(live[0] < target, 'newer_release_present')
    if target == 14:
        require(live[0] == 12, 'build_12_must_be_published')
    return live[0], existing


def us_only(api, edit):
    result = api('GET', edit + '/countryAvailability/beta')
    require(result.get('restOfWorld', False) is False and result.get('syncWithProduction', False) is False
            and [item['countryCode'] for item in result.get('countries', [])] == ['US'],
            'open_test_must_target_only_the_us')


def completed_version(track):
    releases = track.get('releases', [])
    require(track.get('track') == TRACK and len(releases) == 1, 'expected_single_open_test')
    release = releases[0]
    versions = release.get('versionCodes', [])
    require(release.get('status') == 'completed' and len(versions) == 1
            and 'userFraction' not in release and 'countryTargeting' not in release,
            'expected_completed_full_rollout')
    return code(versions[0])


def inspect_edit(api):
    """Compare lifecycle and editable track without uploading, updating or committing."""
    lifecycle = summaries(api)
    edit_id = api('POST', '/edits', {})['id']
    require(isinstance(edit_id, str) and re.fullmatch(r'[A-Za-z0-9_-]+', edit_id), 'invalid_edit_id')
    edit = '/edits/' + edit_id
    try:
        track = api('GET', edit + '/tracks/beta')
        require(track.get('track') == TRACK, 'wrong_track')
        releases = track.get('releases', [])
        require(isinstance(releases, list) and len(releases) < 20, 'invalid_track_releases')
        editable = []
        for release in releases:
            status = release.get('status')
            versions = release.get('versionCodes')
            require(status in ('draft', 'completed', 'inProgress', 'halted')
                    and isinstance(versions, list) and versions, 'invalid_track_releases')
            editable.append({'status': status, 'versions': [code(v) for v in versions],
                             'hasUserFraction': 'userFraction' in release,
                             'hasCountryTargeting': 'countryTargeting' in release})
        result = {'lifecycleBefore': lifecycle, 'editableReleases': editable}
        try:
            us_only(api, edit)
        except PlayError as error:
            result['targeting'] = str(error)
        else:
            result['targeting'] = 'us_only'
        try:
            other_tracks(api, edit)
        except PlayError as error:
            result['otherTracks'] = str(error)
        else:
            result['otherTracks'] = 'consistent'
        bundles = api('GET', edit + '/bundles').get('bundles', [])
        require(isinstance(bundles, list), 'invalid_bundles')
        result['bundleVersions'] = sorted(code(bundle['versionCode']) for bundle in bundles)
        result['lifecycleAfter'] = summaries(api)
        return result
    finally:
        api('DELETE', edit)


def read_bundle(path):
    data = path.read_bytes()
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        require({'base/manifest/AndroidManifest.xml', 'BundleConfig.pb'} <= set(archive.namelist()),
                'expected_android_app_bundle')
    return data


def verify_bundle(bundle, target, digest):
    require(code(bundle['versionCode']) == target, 'wrong_uploaded_version')
    require(bundle.get('sha256', '').lower() == digest, 'wrong_bundle_sha256')


def publish(api, target, payload=None, *, first_open_test=False, recovery=False):
    """None means preflight. No mutation outside a fresh disposable edit."""
    target = code(target)
    require(not recovery or (first_open_test and target == 14), 'wrong_recovery_target')
    require(target >= 14, 'release_must_be_14_or_later')
    require(not first_open_test or target == 14, 'first_open_test_requires_version_14')
    previous, existing = check_lifecycle(api, target, first_open_test)
    if recovery:
        require((previous, existing) == (None, None), 'recovery_release_already_present')
    edit_id = api('POST', '/edits', {})['id']
    require(isinstance(edit_id, str) and re.fullmatch(r'[A-Za-z0-9_-]+', edit_id), 'invalid_edit_id')
    edit = '/edits/' + edit_id
    committed = False
    try:
        us_only(api, edit)
        track = api('GET', edit + '/tracks/beta')
        if first_open_test and previous is None and track.get('releases', []) == []:
            require(track.get('track') == TRACK, 'wrong_track')
            current = None
        else:
            current = completed_version(track)
        # On Dec 27, the Console showed beta 11 superseded and not published,
        # 12 inactive, and 11 published only on internal. The disposable edit
        # nevertheless retained completed beta 11 while lifecycle was empty.
        # Scope this exact reconciliation to the first-open-test 14 only.
        retained_11 = first_open_test and previous is None and existing is None and current == 11
        # The inspection, preflight and upload use separate edits. Never fall
        # through to normal bundle reuse if the observed baseline has changed.
        if recovery:
            require(retained_11, 'recovery_baseline_changed')
        require(current == previous or (existing and current == target) or retained_11, 'open_test_changed')
        other_releases = other_tracks(api, edit)
        bundles = api('GET', edit + '/bundles').get('bundles', [])
        require(isinstance(bundles, list), 'invalid_bundles')
        if retained_11:
            # Independently corroborate the known internal-only configuration;
            # reject every different release, conflict, or pre-existing target.
            require({name: releases for name, releases in other_releases.items() if releases}
                    == {'internal': [(11, 'completed')]}, 'retained_11_other_tracks_changed')
            require([code(b['versionCode']) for b in bundles] == [11], 'retained_11_bundles_changed')
            require(check_lifecycle(api, target, first_open_test) == (None, None), 'review_changed')
        matching = [b for b in bundles if code(b['versionCode']) == target]
        require(len(matching) <= 1, 'ambiguous_bundle')
        if payload is None:
            require(not matching and not existing, 'target_version_already_present')
            return 'preflight_passed'
        digest = hashlib.sha256(payload).hexdigest()
        if matching:
            verify_bundle(matching[0], target, digest)
        else:
            require(not existing, 'cannot_verify_existing_bundle')
            uploaded = api('POST', edit + '/bundles?uploadType=media', payload)
            verify_bundle(uploaded, target, digest)
        if existing:
            return 'already_' + existing.lower()

        release = {'name': f'Borrowhood {target} – U.S. open testing',
                   'versionCodes': [str(target)], 'status': 'completed'}
        updated = api('PUT', edit + '/tracks/beta', {'track': TRACK, 'releases': [release]})
        require(completed_version(updated) == target, 'wrong_updated_track')
        require(api('POST', edit + ':validate').get('id') == edit_id, 'edit_validation_failed')
        us_only(api, edit)
        require(other_tracks(api, edit) == other_releases, 'other_tracks_changed')
        require(check_lifecycle(api, target, first_open_test) == (previous, None), 'review_changed')
        # The default behavior cancels reviews already underway. Never use that
        # default or retry with changesNotSentForReview after a refusal.
        # https://developers.google.com/android-publisher/api-ref/rest/v3/edits/commit
        result = api('POST', edit + ':commit?changesInReviewBehavior=ERROR_IF_IN_REVIEW')
        require(result.get('id') == edit_id, 'commit_outcome_unknown')
        committed = True
        return 'submitted_for_review'
    finally:
        if not committed:
            # Delete only an edit created by this run. Retain the original error.
            failing = sys.exc_info()[0] is not None
            try:
                api('DELETE', edit)
            except PlayError:
                if not failing:
                    raise PlayError('edit_cleanup_failed') from None
                print(json.dumps({'warning': 'edit_cleanup_unconfirmed'}), file=sys.stderr)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    modes = parser.add_mutually_exclusive_group(required=True)
    modes.add_argument('--check-access', action='store_true')
    modes.add_argument('--check-only', action='store_true')
    modes.add_argument('--inspect-edit', action='store_true')
    modes.add_argument('--bundle', type=Path)
    parser.add_argument('--version-code')
    parser.add_argument('--first-open-test', action='store_true')
    parser.add_argument('--recovery-324-14', action='store_true')
    args = parser.parse_args(argv)
    report = {'package': PACKAGE, 'track': TRACK}
    try:
        recovery_ref = os.environ.get('GITHUB_REF') == 'refs/heads/testflight-release/recovery-324-14'
        if args.check_only or args.bundle:
            require(recovery_ref == args.recovery_324_14, 'recovery_scope_mismatch')
        else:
            require(not args.recovery_324_14, 'invalid_recovery_mode')
        if args.check_access:
            require(args.version_code is None and not args.first_open_test, 'access_check_takes_no_version')
            report.update(result='release_state_readable', releases=summaries(request))
        elif args.inspect_edit:
            require(args.version_code is None and not args.first_open_test, 'inspect_edit_takes_no_version')
            report.update(result='edit_state_inspected', **inspect_edit(request))
        else:
            version = code(args.version_code)
            report['versionCode'] = version
            payload = None
            if args.bundle:
                payload = read_bundle(args.bundle)
                if args.recovery_324_14:
                    temp = Path(os.environ['RUNNER_TEMP'])
                    require(args.bundle == temp / 'borrowhood.aab' and
                            hashlib.sha256(payload).hexdigest() == (temp / 'borrowhood.sha256').read_text().strip(),
                            'recovery_bundle_changed')
            report['result'] = publish(request, version, payload, first_open_test=args.first_open_test,
                                       recovery=args.recovery_324_14)
    except PlayError as error:
        report.update(error=str(error), httpStatus=error.status)
    except (KeyError, TypeError, AttributeError, OSError, ValueError, zipfile.BadZipFile):
        report['error'] = 'invalid_bundle_or_unexpected_play_response'
    failed = 'error' in report
    print(json.dumps(report), file=sys.stderr if failed else sys.stdout)
    return int(failed)


if __name__ == '__main__':
    sys.exit(main())
