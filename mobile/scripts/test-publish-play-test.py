"""Exercise the publisher entirely offline. No Play credentials or network needed."""
from contextlib import redirect_stdout, redirect_stderr
import hashlib
import io
import json
import os
from pathlib import Path
import runpy
import unittest
from unittest.mock import patch
import zipfile

script = runpy.run_path(str(Path(__file__).with_name('publish-play-test.py')))
main, publish, PlayError = (script[key] for key in ('main', 'publish', 'PlayError'))
EDIT = '/edits/abc-123'
REVIEWS = '/tracks/beta/releases'
TRACK = EDIT + '/tracks/beta'
TRACKS = EDIT + '/tracks'
PRODUCTION = '/tracks/production/releases'
QA = '/tracks/qa/releases'
COUNTRIES = EDIT + '/countryAvailability/beta'
BUNDLES = EDIT + '/bundles'
UPLOAD = BUNDLES + '?uploadType=media'
COMMIT = EDIT + ':commit?changesInReviewBehavior=ERROR_IF_IN_REVIEW'
US = {'countries': [{'countryCode': 'US'}]}
archive = io.BytesIO()
with zipfile.ZipFile(archive, 'w') as bundle:
    bundle.writestr('base/manifest/AndroidManifest.xml', 'manifest')
    bundle.writestr('BundleConfig.pb', 'config')
AAB = archive.getvalue()
BUNDLE = {'versionCode': 14, 'sha256': hashlib.sha256(AAB).hexdigest()}


def summary(version=12, state='PUBLISHED', name='beta'):
    return {'track': name, 'releaseLifecycleState': 'RELEASE_LIFECYCLE_STATE_' + state,
            'activeArtifacts': [{'versionCode': version}]}


def track(version=12, **extra):
    return {'track': 'beta', 'releases': [{'versionCodes': [str(version)], 'status': 'completed', **extra}]}


class Play:
    """Only the exact endpoints needed for U.S. beta publishing are recognized."""
    def __init__(self):
        self.calls = []
        self.responses = {
            ('GET', REVIEWS): {'releases': [summary()]},
            ('POST', '/edits'): {'id': 'abc-123'},
            ('GET', COUNTRIES): US,
            ('GET', TRACK): track(),
            ('GET', TRACKS): {'tracks': [track(), {'track': 'production'}, {**track(9), 'track': 'qa'}]},
            ('GET', PRODUCTION): {},
            ('GET', QA): {'releases': [summary(9, name='qa')]},
            ('GET', BUNDLES): {'bundles': []},
            ('POST', UPLOAD): BUNDLE,
            ('PUT', TRACK): lambda data: data,
            ('POST', EDIT + ':validate'): {'id': 'abc-123'},
            ('POST', COMMIT): {'id': 'abc-123'},
            ('DELETE', EDIT): {},
        }

    def __call__(self, method, route, data=None):
        self.calls.append((method, route, data))
        response = self.responses[method, route]
        if isinstance(response, Exception):
            raise response
        return response(data) if callable(response) else response

    def routes(self):
        return [(m, r) for m, r, _ in self.calls]


class PublisherTests(unittest.TestCase):
    def setUp(self):
        self.api = Play()
        self.enterContext(patch.dict(main.__globals__, {'request': self.api}))
        self.enterContext(patch.object(Path, 'read_bytes', return_value=AAB))
        self.enterContext(patch.dict(os.environ, {'PLAY_ACCESS_TOKEN': 'fixture-secret'}))
        self.https = self.enterContext(patch('http.client.HTTPSConnection'))

    def cli(self, *args, expected=0):
        with redirect_stdout(io.StringIO()) as out, redirect_stderr(io.StringIO()) as err:
            self.assertEqual(main(list(args)), expected)
        self.assertNotIn('fixture-secret', out.getvalue() + err.getvalue())
        return json.loads(err.getvalue() if expected else out.getvalue())

    def test_read_access_while_12_under_review(self):
        self.api.responses['GET', REVIEWS] = {'releases': [summary(12, 'IN_REVIEW')]}
        report = self.cli('--check-access')
        self.assertEqual(report['releases'], [['IN_REVIEW', [12]]])
        self.assertEqual(self.api.routes(), [('GET', REVIEWS)])

    def test_denied_access_and_transport_redaction(self):
        response = self.https.return_value.getresponse.return_value
        with patch.dict(main.__globals__, {'request': script['request']}):
            for status in (301, 401, 403, 500):
                response.status = status
                self.assertEqual(self.cli('--check-access', expected=1)['httpStatus'], status)
            response.read.assert_not_called()
            self.https.assert_called_with('androidpublisher.googleapis.com', timeout=60)
            self.assertEqual(self.https.return_value.request.call_args.args,
                             ('GET', '/androidpublisher/v3/applications/com.borrowhood.app' + REVIEWS))
            with patch.dict(os.environ, {'PLAY_ACCESS_TOKEN': ''}):
                self.assertEqual(self.cli('--check-access', expected=1)['error'], 'missing_or_invalid_access_token')
            self.https.return_value.request.side_effect = TimeoutError('fixture-secret')
            self.cli('--check-access', expected=1)

    def test_empty_release_list_204_only(self):
        response = self.https.return_value.getresponse.return_value
        response.status = 204
        response.read.return_value = b''
        with patch.dict(main.__globals__, {'request': script['request']}):
            self.assertEqual(self.cli('--check-access')['releases'], [])
            self.assertEqual(script['request']('GET', PRODUCTION), {'releases': []})
            with self.assertRaises(PlayError):
                script['request']('GET', TRACK)
            response.status = 200
            self.assertEqual(self.cli('--check-access', expected=1)['error'],
                             'play_connection_or_response_error')
            response.status = 204
            response.read.return_value = b'not empty'
            self.assertEqual(self.cli('--check-access', expected=1)['error'],
                             'play_connection_or_response_error')

    def test_preflight_only_disposes_own_edit(self):
        self.assertEqual(self.cli('--check-only', '--version-code', '14')['result'], 'preflight_passed')
        self.assertEqual(self.api.routes(), [('GET', REVIEWS), ('POST', '/edits'), ('GET', COUNTRIES),
                                             ('GET', TRACK), ('GET', TRACKS), ('GET', PRODUCTION),
                                             ('GET', QA), ('GET', BUNDLES), ('DELETE', EDIT)])

    def test_cli_invalid_inputs_cannot_publish(self):
        for args in (['--check-access', '--version-code', '14'], ['--check-only'],
                     ['--bundle', 'app.aab', '--version-code', '13']):
            self.cli(*args, expected=1)
        with self.assertRaises(SystemExit), redirect_stderr(io.StringIO()):
            main(['--check-access', '--bundle', 'app.aab'])
        self.assertEqual(self.api.calls, [])

    def test_submit_14_once_only_on_beta(self):
        report = self.cli('--bundle', 'app.aab', '--version-code', '14')
        self.assertEqual(report['result'], 'submitted_for_review')
        self.assertIn(('POST', UPLOAD, AAB), self.api.calls)
        update, = [body for method, _, body in self.api.calls if method == 'PUT']
        self.assertEqual(update['track'], 'beta')
        self.assertEqual(update['releases'][0]['versionCodes'], ['14'])
        self.assertEqual(update['releases'][0]['status'], 'completed')
        self.assertEqual(self.api.routes()[-7:], [('POST', EDIT + ':validate'), ('GET', COUNTRIES),
                                                 ('GET', TRACKS), ('GET', PRODUCTION), ('GET', QA),
                                                 ('GET', REVIEWS), ('POST', COMMIT)])

    def test_other_unpublished_changes_block_preflight_and_upload(self):
        for name, endpoint in (('production', PRODUCTION), ('qa', QA)):
            for state in ('DRAFT', 'NOT_SENT_FOR_REVIEW', 'IN_REVIEW', 'APPROVED_NOT_PUBLISHED',
                          'NOT_APPROVED', 'UNSPECIFIED'):
                for payload in (None, AAB):
                    api = Play()
                    api.responses['GET', endpoint] = {'releases': [summary(15, state, name)]}
                    with self.subTest(name=name, state=state, check=payload is None), self.assertRaises(PlayError):
                        publish(api, 14, payload)
                    self.assertNotIn(('POST', UPLOAD), api.routes())
                    self.assertNotIn(('POST', COMMIT), api.routes())
                    self.assertEqual(api.routes()[-1], ('DELETE', EDIT))

    def test_custom_track_lookup_is_encoded_and_redacted(self):
        name = 'wear:fixture-secret QA'
        self.api.responses['GET', TRACKS]['tracks'].append({'track': name})
        route = '/tracks/wear:fixture-secret%20QA/releases'
        self.api.responses['GET', route] = {'releases': [summary(19, 'NOT_SENT_FOR_REVIEW', name)]}
        result = self.cli('--check-only', '--version-code', '14', expected=1)
        self.assertEqual(result['error'], 'unresolved_other_track_release')
        self.assertIn(('GET', route), self.api.routes())

    def test_incomplete_or_ambiguous_other_tracks_fail_closed(self):
        for endpoint, value in ((TRACKS, {}), (TRACKS, {'tracks': [track()]}),
                                (TRACKS, {'tracks': [{'track': 'production'}]}),
                                (TRACKS, {'tracks': [track(), track(), {'track': 'production'}]}),
                                (TRACKS, {'tracks': [track(), {'track': 'production'}, {'track': '../x'}]}),
                                (TRACKS, {'tracks': [track(), {**track(1, status='draft'), 'track': 'production'}]}),
                                (TRACKS, PlayError('play_access_denied', 403)),
                                (PRODUCTION, PlayError('play_request_failed', 404)),
                                (PRODUCTION, {'releases': [summary(15, name='production')]}),
                                (QA, {}), (QA, {'releases': [summary(9, name='production')]}),
                                (QA, {'releases': [summary(9, name='qa')] * 20}),
                                (QA, {'releases': [summary(9, name='qa')], 'nextPageToken': 'x'})):
            api = Play()
            api.responses['GET', endpoint] = value
            with self.subTest(endpoint=endpoint, value=value), self.assertRaises(PlayError):
                publish(api, 14, AAB)
            self.assertNotIn(('POST', UPLOAD), api.routes())
            self.assertEqual(api.routes()[-1], ('DELETE', EDIT))

    def test_second_scan_blocks_late_changes_even_after_upload(self):
        for endpoint, value in ((PRODUCTION, {'releases': [summary(17, 'NOT_SENT_FOR_REVIEW', 'production')]}),
                                (QA, {'releases': [summary(17, 'IN_REVIEW', 'qa')]}),
                                (TRACKS, {'tracks': [track(14), {'track': 'production'}]})):
            api = Play()
            replies = iter([api.responses['GET', endpoint], value])
            api.responses['GET', endpoint] = lambda _: next(replies)
            with self.subTest(endpoint=endpoint), self.assertRaises(PlayError):
                publish(api, 14, AAB)
            self.assertIn(('POST', UPLOAD), api.routes())
            self.assertNotIn(('POST', COMMIT), api.routes())
            self.assertEqual(api.routes()[-1], ('DELETE', EDIT))

    def test_future_release_uses_current_track(self):
        self.api.responses['GET', REVIEWS] = {'releases': [summary(14)]}
        self.api.responses['GET', TRACK] = track(14)
        self.api.responses['POST', UPLOAD] = {**BUNDLE, 'versionCode': 15}
        self.assertEqual(publish(self.api, 15, AAB), 'submitted_for_review')

    def test_requires_12_published_and_no_other_open_changes(self):
        for items in ([], [summary(11)], [summary(13)], [summary(15)], [summary(12, 'IN_REVIEW')],
                      [summary(), summary(13, 'IN_REVIEW')], [summary(), summary(14, 'DRAFT')],
                      [summary(), summary(14, 'NOT_SENT_FOR_REVIEW')], [summary(14, 'NOT_APPROVED')],
                      [{**summary(), 'track': 'internal'}], [summary()] * 20):
            api = Play()
            api.responses['GET', REVIEWS] = {'releases': items}
            with self.subTest(items=items), self.assertRaises(PlayError):
                publish(api, 14, AAB)
            self.assertEqual(api.routes(), [('GET', REVIEWS)])

    def first_open_test(self):
        api = Play()
        api.responses['GET', REVIEWS] = {}
        api.responses['GET', TRACK] = {'track': 'beta', 'releases': []}
        api.responses['GET', TRACKS] = {'tracks': [api.responses['GET', TRACK], {'track': 'production'},
                                                  {**track(9), 'track': 'qa'}]}
        return api

    def test_inspect_edit_reports_disagreement_but_never_changes_track(self):
        api = self.first_open_test()
        api.responses['GET', TRACK] = track(11)
        api.responses['GET', BUNDLES] = {'bundles': [{'versionCode': 12}, {'versionCode': 11}]}
        with patch.dict(main.__globals__, {'request': api}):
            report = self.cli('--inspect-edit')
        self.assertEqual(report['result'], 'edit_state_inspected')
        self.assertEqual(report['lifecycleBefore'], [])
        self.assertEqual(report['lifecycleAfter'], [])
        self.assertEqual(report['editableReleases'], [
            {'status': 'completed', 'versions': [11], 'hasUserFraction': False,
             'hasCountryTargeting': False}])
        self.assertEqual(report['targeting'], 'us_only')
        self.assertEqual(report['otherTracks'], 'consistent')
        self.assertEqual(report['bundleVersions'], [11, 12])
        self.assertEqual(api.routes()[-1], ('DELETE', EDIT))
        self.assertTrue(all(method == 'GET' or (method, route) in
                            {('POST', '/edits'), ('DELETE', EDIT)}
                            for method, route in api.routes()))
        with self.assertRaises(PlayError):
            publish(api, 14, AAB, first_open_test=True)
        self.assertNotIn(('POST', UPLOAD), api.routes())
        self.assertNotIn(('POST', COMMIT), api.routes())

    def test_inspect_edit_fails_closed_if_cleanup_fails(self):
        self.api.responses['DELETE', EDIT] = PlayError('play_access_denied', 403)
        self.assertEqual(self.cli('--inspect-edit', expected=1)['error'], 'play_access_denied')

    def test_inspect_edit_cannot_accept_version_or_bundle(self):
        self.cli('--inspect-edit', '--version-code', '14', expected=1)
        with self.assertRaises(SystemExit), redirect_stderr(io.StringIO()):
            main(['--inspect-edit', '--bundle', 'app.aab'])
        self.assertEqual(self.api.calls, [])

    def test_first_open_test_preflight_and_submit_after_12_discarded(self):
        for payload, expected in ((None, 'preflight_passed'), (AAB, 'submitted_for_review')):
            api = self.first_open_test()
            self.assertEqual(publish(api, 14, payload, first_open_test=True), expected)
            if payload is None:
                self.assertNotIn(('POST', COMMIT), api.routes())
                self.assertEqual(api.routes()[-1], ('DELETE', EDIT))
            else:
                self.assertEqual(api.routes()[-1], ('POST', COMMIT))
                update, = [data for method, _, data in api.calls if method == 'PUT']
                self.assertEqual(update['releases'][0]['versionCodes'], ['14'])

    def retained_11(self):
        api = self.first_open_test()
        api.responses['GET', TRACK] = track(11)
        api.responses['GET', TRACKS] = {'tracks': [track(11), {'track': 'production'},
                                                  {**track(11), 'track': 'internal'}, {'track': 'qa'}]}
        api.responses['GET', QA] = {}
        api.responses['GET', '/tracks/internal/releases'] = {'releases': [summary(11, name='internal')]}
        api.responses['GET', BUNDLES] = {'bundles': [{'versionCode': 11}]}
        return api

    def test_recovery_rejects_changed_baseline_and_partial_upload(self):
        for track_body in (track(11), {'track': 'beta', 'releases': []}, track(14)):
            for bundles in ([{'versionCode': 11}], [], [BUNDLE], [{'versionCode': 11}, BUNDLE]):
                for payload in (None, AAB):
                    api = self.retained_11()
                    api.responses['GET', TRACK] = track_body
                    api.responses['GET', BUNDLES] = {'bundles': bundles}
                    if track_body == track(11) and bundles == [{'versionCode': 11}]:
                        result = publish(api, 14, payload, first_open_test=True, recovery=True)
                        self.assertEqual(result, 'submitted_for_review' if payload else 'preflight_passed')
                        self.assertEqual(api.routes().count(('POST', COMMIT)), int(bool(payload)))
                        self.assertEqual(api.routes().count(('POST', UPLOAD)), int(bool(payload)))
                    else:
                        with self.assertRaises(PlayError):
                            publish(api, 14, payload, first_open_test=True, recovery=True)
                        self.assertNotIn(('POST', UPLOAD), api.routes())
                        self.assertNotIn(('PUT', TRACK), api.routes())
                        self.assertNotIn(('POST', COMMIT), api.routes())
        for state in ('IN_REVIEW', 'PUBLISHED', 'APPROVED_NOT_PUBLISHED', 'NOT_SENT_FOR_REVIEW'):
            api = self.retained_11()
            api.responses['GET', REVIEWS] = {'releases': [summary(14, state)]}
            with self.assertRaises(PlayError):
                publish(api, 14, AAB, first_open_test=True, recovery=True)
            self.assertEqual(api.routes(), [('GET', REVIEWS)])

    def test_recovery_cli_checks_exact_payload_and_scope_before_play(self):
        args = ('--bundle', '/fixture/borrowhood.aab', '--version-code', '14', '--first-open-test')
        flag = '--recovery-324-14'
        with patch.dict(os.environ, {'GITHUB_REF': 'refs/heads/release/paired-mobile'}):
            self.cli(*args, flag, expected=1)
        env = {'RUNNER_TEMP': '/fixture', 'GITHUB_REF': 'refs/heads/testflight-release/recovery-324-14'}
        with patch.dict(os.environ, env):
            self.cli(*args, expected=1)
            self.cli('--check-access', flag, expected=1)
            with patch.object(Path, 'read_text', return_value='f' * 64):
                self.assertEqual(self.cli(*args, flag, expected=1)['error'], 'recovery_bundle_changed')
            self.assertEqual(self.api.routes(), [])
            api = self.retained_11()
            with patch.object(Path, 'read_text', return_value=BUNDLE['sha256']), patch.dict(
                    main.__globals__, {'request': api}):
                self.cli(*args[:-1], flag, expected=1)
                self.cli('--bundle', '/fixture/wrong.aab', *args[2:], flag, expected=1)
                self.assertEqual(api.routes(), [])
                self.assertEqual(self.cli(*args, flag)['result'], 'submitted_for_review')
                self.assertEqual(api.routes().count(('POST', UPLOAD)), 1)
                self.assertEqual(api.routes().count(('POST', COMMIT)), 1)

    def test_retained_obsolete_11_only_for_first_open_14(self):
        for payload, expected in ((None, 'preflight_passed'), (AAB, 'submitted_for_review')):
            api = self.retained_11()
            self.assertEqual(publish(api, 14, payload, first_open_test=True), expected)
            if payload is None:
                self.assertEqual(api.routes()[-1], ('DELETE', EDIT))
                self.assertNotIn(('POST', UPLOAD), api.routes())
                self.assertNotIn(('PUT', TRACK), api.routes())
                self.assertNotIn(('POST', COMMIT), api.routes())
            else:
                update, = [body for method, _, body in api.calls if method == 'PUT']
                self.assertEqual(update['track'], 'beta')
                self.assertEqual(update['releases'][0]['versionCodes'], ['14'])
                self.assertEqual(api.routes()[-1], ('POST', COMMIT))
        for target, first in ((14, False), (15, True)):
            api = self.retained_11()
            with self.assertRaises(PlayError):
                publish(api, target, AAB, first_open_test=first)
            self.assertNotIn(('POST', UPLOAD), api.routes())

    def test_retained_11_rejects_any_conflicting_configuration(self):
        cases = [
            (TRACK, track(12)), (TRACK, track(14)), (TRACK, track(11, status='draft')),
            (TRACK, track(11, status='halted')), (TRACK, track(11, status='inProgress')),
            (TRACK, track(11, userFraction=.5)), (TRACK, track(11, countryTargeting={})),
            (TRACK, track(versionCodes=['11', '12'])), (TRACK, {**track(11), 'track': 'production'}),
            (TRACK, {'track': 'beta', 'releases': track(11)['releases'] * 2}),
            (COUNTRIES, {'countries': [{'countryCode': 'CA'}]}),
            (COUNTRIES, {**US, 'syncWithProduction': True}),
            (BUNDLES, {'bundles': []}), (BUNDLES, {'bundles': [{'versionCode': 11}, BUNDLE]}),
            (BUNDLES, {'bundles': [{'versionCode': 11}, {'versionCode': 12}]}),
            (TRACKS, {'tracks': [track(11), {'track': 'production'}]}),
            (TRACKS, {'tracks': [track(11), {**track(11), 'track': 'production'},
                                  {**track(11), 'track': 'internal'}]}),
            (TRACKS, {'tracks': [track(11), {'track': 'production'},
                                  {**track(11, status='halted'), 'track': 'internal'}]}),
            ('/tracks/internal/releases', {'releases': [summary(12, name='internal')]}),
        ]
        cases.extend((REVIEWS, {'releases': [summary(11, state)]})
                     for state in ('DRAFT', 'NOT_SENT_FOR_REVIEW', 'IN_REVIEW',
                                   'APPROVED_NOT_PUBLISHED', 'NOT_APPROVED', 'PUBLISHED'))
        for endpoint, value in cases:
            for payload in (None, AAB):
                api = self.retained_11()
                api.responses['GET', endpoint] = value
                with self.subTest(endpoint=endpoint, value=value, preflight=payload is None), self.assertRaises(PlayError):
                    publish(api, 14, payload, first_open_test=True)
                self.assertNotIn(('POST', UPLOAD), api.routes())
                self.assertNotIn(('PUT', TRACK), api.routes())
                self.assertNotIn(('POST', COMMIT), api.routes())

    def test_retained_11_lifecycle_race_blocks_before_upload(self):
        for payload in (None, AAB):
            api = self.retained_11()
            replies = iter([{}, {'releases': [summary(11, 'PUBLISHED')]}])
            api.responses['GET', REVIEWS] = lambda _: next(replies)
            with self.assertRaises(PlayError):
                publish(api, 14, payload, first_open_test=True)
            self.assertNotIn(('POST', UPLOAD), api.routes())
            self.assertNotIn(('POST', COMMIT), api.routes())
            self.assertEqual(api.routes()[-1], ('DELETE', EDIT))

    def test_retained_11_later_lifecycle_change_prevents_commit(self):
        api = self.retained_11()
        replies = iter([{}, {}, {'releases': [summary(11, 'PUBLISHED')]}])
        api.responses['GET', REVIEWS] = lambda _: next(replies)
        with self.assertRaises(PlayError):
            publish(api, 14, AAB, first_open_test=True)
        self.assertIn(('POST', UPLOAD), api.routes())
        self.assertNotIn(('POST', COMMIT), api.routes())
        self.assertEqual(api.routes()[-1], ('DELETE', EDIT))

    def test_first_open_test_never_cancels_or_replaces_an_existing_release(self):
        for state in ('DRAFT', 'NOT_SENT_FOR_REVIEW', 'IN_REVIEW', 'APPROVED_NOT_PUBLISHED',
                      'NOT_APPROVED', 'PUBLISHED'):
            api = self.first_open_test()
            api.responses['GET', REVIEWS] = {'releases': [summary(12, state)]}
            with self.subTest(state=state), self.assertRaises(PlayError):
                publish(api, 14, AAB, first_open_test=True)
            self.assertEqual(api.routes(), [('GET', REVIEWS)])
        api = self.first_open_test()
        api.responses['GET', TRACK] = track(12)
        with self.assertRaises(PlayError):
            publish(api, 14, AAB, first_open_test=True)
        self.assertNotIn(('POST', UPLOAD), api.routes())
        self.assertNotIn(('POST', COMMIT), api.routes())

    def test_first_open_test_rechecks_lifecycle_before_commit(self):
        api = self.first_open_test()
        replies = iter([{}, {'releases': [summary(12, 'IN_REVIEW')]}])
        api.responses['GET', REVIEWS] = lambda _: next(replies)
        with self.assertRaises(PlayError):
            publish(api, 14, AAB, first_open_test=True)
        self.assertNotIn(('POST', COMMIT), api.routes())
        self.assertEqual(api.routes()[-1], ('DELETE', EDIT))

    def test_first_open_test_retry_does_not_resubmit(self):
        for state in ('PUBLISHED', 'IN_REVIEW', 'APPROVED_NOT_PUBLISHED'):
            api = self.first_open_test()
            api.responses['GET', REVIEWS] = {'releases': [summary(14, state)]}
            api.responses['GET', TRACK] = track(14)
            api.responses['GET', BUNDLES] = {'bundles': [BUNDLE]}
            self.assertEqual(publish(api, 14, AAB, first_open_test=True), 'already_' + state.lower())
            self.assertNotIn(('POST', UPLOAD), api.routes())
            self.assertNotIn(('POST', COMMIT), api.routes())

    def test_first_open_test_is_only_for_version_14(self):
        api = self.first_open_test()
        with self.assertRaises(PlayError):
            publish(api, 15, AAB, first_open_test=True)
        self.assertEqual(api.calls, [])

    def test_unsafe_target_or_paused_track_fails_before_upload(self):
        for endpoint, values in [(COUNTRIES, [{}, {'countries': [{'countryCode': 'CA'}]},
                                                {'countries': US['countries'] + [{'countryCode': 'CA'}]},
                                                {**US, 'restOfWorld': True}, {**US, 'syncWithProduction': True}]),
                                 (TRACK, [track(11), track(status='halted'), track(status='inProgress'),
                                          track(userFraction=.5), track(countryTargeting={}),
                                          {**track(), 'track': 'production'}, track(versionCodes=['11', '12'])])]:
            for value in values:
                api = Play()
                api.responses['GET', endpoint] = value
                with self.subTest(value=value), self.assertRaises(PlayError):
                    publish(api, 14, AAB)
                self.assertNotIn(('POST', UPLOAD), api.routes())
                self.assertEqual(api.routes()[-1], ('DELETE', EDIT))

    def test_mismatched_upload_or_cached_bundle(self):
        for bad in ({**BUNDLE, 'versionCode': 13}, {**BUNDLE, 'sha256': '0' * 64}, {'versionCode': 14}):
            for cached in (False, True):
                if cached and bad['versionCode'] != 14:
                    continue
                api = Play()
                api.responses['POST', UPLOAD] = bad
                api.responses['GET', BUNDLES] = {'bundles': [bad] if cached else []}
                with self.assertRaises(PlayError):
                    publish(api, 14, AAB)
                self.assertNotIn(('PUT', TRACK), api.routes())
                self.assertEqual(api.routes()[-1], ('DELETE', EDIT))

    def test_existing_upload_reused_only_after_hash_check(self):
        self.api.responses['GET', BUNDLES] = {'bundles': [BUNDLE]}
        self.assertEqual(publish(self.api, 14, AAB), 'submitted_for_review')
        self.assertNotIn(('POST', UPLOAD), self.api.routes())

    def test_existing_target_no_resubmission(self):
        for state in ('PUBLISHED', 'IN_REVIEW', 'APPROVED_NOT_PUBLISHED'):
            api = Play()
            previous = [] if state == 'PUBLISHED' else [summary()]
            api.responses['GET', REVIEWS] = {'releases': previous + [summary(14, state)]}
            api.responses['GET', TRACK] = track(14)
            api.responses['GET', BUNDLES] = {'bundles': [BUNDLE]}
            self.assertEqual(publish(api, 14, AAB), 'already_' + state.lower())
            self.assertEqual(api.routes()[-1], ('DELETE', EDIT))
            self.assertNotIn(('PUT', TRACK), api.routes())
            self.assertNotIn(('POST', COMMIT), api.routes())

    def test_conflicting_changes_before_commit(self):
        for endpoint, changed in ((COUNTRIES, {**US, 'restOfWorld': True}),
                                  (REVIEWS, {'releases': [summary(), summary(14, 'IN_REVIEW')]})):
            api = Play()
            values = iter([api.responses['GET', endpoint], changed])
            api.responses['GET', endpoint] = lambda _: next(values)
            with self.assertRaises(PlayError):
                publish(api, 14, AAB)
            self.assertNotIn(('POST', COMMIT), api.routes())
            self.assertEqual(api.routes()[-1], ('DELETE', EDIT))

    def test_no_retry_or_review_bypass(self):
        self.api.responses['POST', COMMIT] = PlayError('commit_blocked_check_existing_review', 400)
        self.cli('--bundle', 'app.aab', '--version-code', '14', expected=1)
        self.assertEqual(self.api.routes().count(('POST', COMMIT)), 1)
        self.assertEqual(self.api.routes()[-1], ('DELETE', EDIT))

    def test_preflight_cleanup_failure_is_visible(self):
        self.api.responses['DELETE', EDIT] = PlayError('play_access_denied', 403)
        self.assertEqual(self.cli('--check-only', '--version-code', '14', expected=1)['error'],
                         'edit_cleanup_failed')


if __name__ == '__main__':
    unittest.main()
