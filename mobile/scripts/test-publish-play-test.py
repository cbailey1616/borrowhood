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


def summary(version=12, state='PUBLISHED'):
    return {'track': 'beta', 'releaseLifecycleState': 'RELEASE_LIFECYCLE_STATE_' + state,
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

    def test_preflight_only_disposes_own_edit(self):
        self.assertEqual(self.cli('--check-only', '--version-code', '14')['result'], 'preflight_passed')
        self.assertEqual(self.api.routes(), [('GET', REVIEWS), ('POST', '/edits'), ('GET', COUNTRIES),
                                             ('GET', TRACK), ('GET', BUNDLES), ('DELETE', EDIT)])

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
        self.assertEqual(self.api.routes()[-4:], [('POST', EDIT + ':validate'), ('GET', COUNTRIES),
                                                 ('GET', REVIEWS), ('POST', COMMIT)])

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
