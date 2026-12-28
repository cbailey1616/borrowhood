import copy
import json
import os
from pathlib import Path
import runpy
import tempfile
import unittest
from unittest.mock import patch

HERE = Path(__file__).resolve().parent
r = runpy.run_path(str(HERE / 'recover-test-pair.py'))
download = runpy.run_path(str(HERE / 'download-eas-bundle.py'))
REVISION = r['REVISION']
IDS = r['IDS']
PKG = r['PACKAGE']
PROJECT = r['PROJECT']
OTHER = 'f' * 40


def config():
    return {'owner': 'cbailey1616', 'slug': 'borrowhood', 'version': '1.0.0',
            'extra': {'eas': {'projectId': PROJECT}},
            'android': {'package': PKG, 'versionCode': 14},
            'ios': {'bundleIdentifier': PKG, 'buildNumber': '324'}}


def build(platform):
    return dict(id=IDS[platform], status='FINISHED', platform=platform.upper(),
                app={'id': PROJECT, 'slug': 'borrowhood', 'ownerAccount': {'name': 'cbailey1616'}},
                appIdentifier=PKG, appVersion='1.0.0', appBuildVersion=r['VERSIONS'][platform],
                buildProfile=('android-store' if platform == 'android' else 'testflight'),
                distribution='STORE', gitCommitHash=REVISION, isForIosSimulator=False,
                createdAt='2026-12-27T23:00:00Z', completedAt='2026-12-28T00:00:00Z',
                artifacts={'applicationArchiveUrl': 'https://example.invalid/signed.aab'})


class RecoveryTests(unittest.TestCase):
    def test_exact_identity_and_original_revision(self):
        for platform in IDS:
            original = build(platform)
            self.assertEqual(r['verify_build'](platform, original, config()), original)
            for delta in ({'id': IDS['ios' if platform == 'android' else 'android']},
                          {'gitCommitHash': OTHER}, {'gitCommitHash': None},
                          {'appIdentifier': 'other'}, {'app': None}, {'appBuildVersion': '999'},
                          {'distribution': 'INTERNAL'}, {'isForIosSimulator': True},
                          {'artifacts': {}}, {'status': 'ERRORED'}, {'buildProfile': 'preview'}):
                with self.subTest(platform=platform, delta=delta):
                    with self.assertRaises(ValueError):
                        r['verify_build'](platform, {**original, **delta}, config())

    def test_download_revision_override_does_not_trust_tooling_sha(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            scripts = root / 'scripts'
            scripts.mkdir()
            (scripts / 'verify-store-build.py').write_bytes((HERE / 'verify-store-build.py').read_bytes())
            (root / 'app.json').write_text(json.dumps({'expo': config()}))
            result = root / 'finished-build.json'
            (root / 'build-result.json').write_text(json.dumps({'id': IDS['android']}))
            output = root / 'borrowhood.aab'
            def fake_fetch(url, path):
                path.write_bytes(b'synthetic fixture')
            main = download['main']
            with patch.dict(main.__globals__, {'HERE': scripts}), patch.dict(os.environ, {'GITHUB_SHA': OTHER}):
                result.write_text(json.dumps(build('android')))
                with patch.dict(main.__globals__, {'download': fake_fetch, 'check_bundle': lambda p, c: None}):
                    # Normal mode correctly rejects the original build under a different tooling SHA.
                    with self.assertRaises(SystemExit):
                        main(result, output)
                    for delta in ({'gitCommitHash': OTHER}, {'id': IDS['ios']}):
                        result.write_text(json.dumps({**build('android'), **delta}))
                        with self.assertRaises(SystemExit):
                            main(result, output, REVISION)
                        self.assertFalse(output.exists())
                    result.write_text(json.dumps(build('android')))
                    main(result, output, REVISION)
                    self.assertEqual(output.read_bytes(), b'synthetic fixture')
                    output.unlink()
                    with patch.dict(os.environ, {'GITHUB_SHA': REVISION}):
                        main(result, output)
                    self.assertEqual(output.read_bytes(), b'synthetic fixture')
        # The existing test-download-eas-bundle suite independently checks the real JAR signature.

    def test_duplicate_submissions(self):
        identities = {p: build(p) for p in IDS}
        old = dict(id='old', platform='IOS', createdAt='2026-12-26T00:00:00Z',
                   submittedBuild={'id': 'older', 'appBuildVersion': '323'})
        r['verify_history']([old], identities, tuple(IDS))
        for item in (
            {**old, 'submittedBuild': {'id': IDS['ios'], 'appBuildVersion': '324'}},
            {**old, 'submittedBuild': {'id': 'different', 'appBuildVersion': '324'}},
            {**old, 'platform': 'ANDROID', 'submittedBuild': {'id': 'other', 'appBuildVersion': '14'}},
            {**old, 'createdAt': '2026-12-28T00:00:00Z', 'submittedBuild': None},
            {**old, 'createdAt': '2026-12-28T00:00:00Z', 'submittedBuild': {'id': 'other', 'appBuildVersion': None}},
        ):
            with self.assertRaises(ValueError):
                r['verify_history']([item], identities, tuple(IDS))

    def test_one_time_invocation_and_original_ref(self):
        env = {'GITHUB_REPOSITORY': r['REPO'], 'GITHUB_EVENT_NAME': 'push',
               'GITHUB_REF': 'refs/heads/' + r['RECOVERY_REF'], 'GITHUB_RUN_ATTEMPT': '1',
               'GITHUB_SHA': OTHER, 'GITHUB_RUN_ID': '12'}
        run = dict(id=12, workflow_id=r['WORKFLOW'], repository={'id': r['REPO_ID']},
                   head_sha=OTHER, head_branch=r['RECOVERY_REF'], run_attempt=1)
        ref = {'object': {'sha': REVISION}}
        recovery = {'object': {'sha': OTHER}}
        runs = {'total_count': 1, 'workflow_runs': [run]}
        old = {'total_count': 2, 'workflow_runs': [{'id': 52116046129}, {'id': r['ORIGINAL_RUN']}]}
        args = [env, run, ref, recovery, runs, old]
        r['validate_invocation'](*args)
        for index, path, value in [
            (0, 'GITHUB_RUN_ATTEMPT', '2'), (0, 'GITHUB_EVENT_NAME', 'workflow_dispatch'),
            (0, 'GITHUB_REF', 'refs/heads/' + r['ORIGINAL_REF']), (1, 'head_sha', REVISION),
            (1, 'workflow_id', 1), (2, 'object', {'sha': OTHER}),
            (3, 'object', {'sha': REVISION}), (4, 'total_count', 2), (5, 'total_count', 3)
        ]:
            changed = copy.deepcopy(args)
            changed[index][path] = value
            with self.assertRaises(ValueError):
                r['validate_invocation'](*changed)

    def test_original_qa_and_audit_gates(self):
        run = dict(id=r['ORIGINAL_RUN'], run_attempt=1, workflow_id=r['WORKFLOW'],
                   repository={'id': r['REPO_ID']}, head_sha=REVISION, head_branch=r['ORIGINAL_REF'],
                   path='.github/workflows/testflight.yml', event='push', status='completed',
                   conclusion='failure')
        def job(job_id, name, conclusion, steps=None):
            return dict(id=job_id, name=name, conclusion=conclusion, status='completed',
                        head_sha=REVISION, run_id=r['ORIGINAL_RUN'], steps=steps or [])
        jobs = [job(i, name, 'success') for i, name in r['GATES'].items()]
        jobs.append(job(161387009972, 'Verify Play access without uploading or creating a release', 'skipped'))
        for platform, i in [('ios', 161388815635), ('android', 161388815643)]:
            jobs.append(job(i, f'Signed {platform} test build', 'failure', [
                {'name': 'Build signed test app', 'conclusion': 'success'},
                {'name': 'Check the exact completed build before reporting it', 'conclusion': 'failure'}]))
        jobs.extend([
            job(161407716314, 'Submit the signed bundle to U.S. open testing', 'skipped'),
            job(161407716450, 'Submit the audited iOS build after Google accepts the test submission', 'skipped')])
        artifact = dict(name='paired-build-inputs', id=r['INPUT_ID'], expired=False,
                        digest='sha256:' + r['INPUT_DIGEST'], workflow_run={
                            'id': r['ORIGINAL_RUN'], 'head_sha': REVISION, 'head_repository_id': r['REPO_ID']})
        def good_run(i, path):
            return dict(id=i, path=path, repository={'id': r['REPO_ID']}, head_sha=REVISION,
                        status='completed', conclusion='success')
        audit_job = job(161451083492, 'audit', 'success', [
            {'name': 'Fetch fresh metadata for the requested archive', 'conclusion': 'success'},
            {'name': 'Inspect the signed app', 'conclusion': 'success'}])
        args = [run, {'total_count': 12, 'jobs': jobs}, {'artifacts': [artifact]},
                good_run(52161203858, '.github/workflows/native-refresh.yml'),
                good_run(52209878518, '.github/workflows/ios-archive-audit.yml'),
                {'total_count': 1, 'jobs': [audit_job]}]
        r['verify_original'](*args)
        for index, key, value in [(0, 'run_attempt', 2), (0, 'head_sha', OTHER),
                                  (1, 'total_count', 11), (2, 'artifacts', []),
                                  (3, 'conclusion', 'failure'), (4, 'head_sha', OTHER),
                                  (5, 'total_count', 2)]:
            changed = copy.deepcopy(args)
            changed[index][key] = value
            with self.assertRaises(ValueError):
                r['verify_original'](*changed)
        for i in [161407660629, 161388815643, 161407716314, 161407716450]:
            changed = copy.deepcopy(args)
            next(j for j in changed[1]['jobs'] if j['id'] == i)['conclusion'] = 'cancelled'
            with self.assertRaises(ValueError):
                r['verify_original'](*changed)
        changed = copy.deepcopy(args)
        changed[2]['artifacts'][0]['digest'] = 'sha256:' + 'f' * 64
        with self.assertRaises(ValueError):
            r['verify_original'](*changed)

    def test_exact_recovery_tooling_qa(self):
        runs = [dict(path=path, head_sha=OTHER, repository={'id': r['REPO_ID']},
                     head_branch='release/paired-mobile', event='push', status='completed',
                     conclusion='success') for path in
                ('.github/workflows/deploy.yml', '.github/workflows/native-refresh.yml',
                 '.github/workflows/store-artwork.yml')]
        response = {'total_count': 3, 'workflow_runs': runs}
        r['verify_tooling_qa'](response, OTHER)
        for delta in ({'conclusion': 'cancelled'}, {'head_sha': REVISION}, {'event': 'pull_request'}):
            changed = copy.deepcopy(response)
            changed['workflow_runs'][0].update(delta)
            with self.assertRaises(ValueError):
                r['verify_tooling_qa'](changed, OTHER)
        with self.assertRaises(ValueError):
            r['verify_tooling_qa']({'total_count': 2, 'workflow_runs': runs[:-1]}, OTHER)

    def test_google_gate(self):
        with tempfile.TemporaryDirectory() as tmp:
            result = Path(tmp) / 'result.json'
            expected = dict(package=PKG, track='beta', versionCode=14, result='submitted_for_review')
            result.write_text(json.dumps(expected))
            r['play_result'](result, 'submitted_for_review')
            for delta in ({'result': 'already_completed'}, {'result': 'preflight_passed'},
                          {'track': 'production'}, {'versionCode': 12}, {'package': 'wrong'},
                          {'error': 'commit_outcome_unknown'}):
                result.write_text(json.dumps({**expected, **delta}))
                with self.assertRaises(ValueError):
                    r['play_result'](result, 'submitted_for_review')


if __name__ == '__main__':
    unittest.main()
