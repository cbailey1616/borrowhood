"""Offline tests for the artwork decision and explicit aggregate gate."""
import copy
from datetime import datetime, timezone
import itertools
from pathlib import Path
import runpy
import subprocess
import unittest
from unittest.mock import patch

P = runpy.run_path(str(Path(__file__).with_name('plan-store-artwork.py')))
NOW = datetime(2026, 12, 30, tzinfo=timezone.utc)
SOURCE = P['ORIGINAL_REVISION']
CANDIDATE = 'b' * 40
OTHER = 'a' * 40


def blob(digest=OTHER, mode='100644', kind='blob'):
    return (mode, kind, digest)


def fixture(original=True):
    run_id = P['ORIGINAL_RUN'] if original else 900
    branch = P['ORIGINAL_BRANCH'] if original else P['REVIEW_BRANCH']
    source = SOURCE if original else OTHER
    run = {'id': run_id, 'head_sha': source, 'head_branch': branch,
           'workflow_id': P['ORIGINAL_WORKFLOW'] if original else P['ARTWORK_WORKFLOW'],
           'path': '.github/workflows/testflight.yml' if original else P['ARTWORK_PATH'],
           'repository': {'id': P['REPO_ID']}, 'head_repository': {'id': P['REPO_ID']},
           'event': 'push', 'run_attempt': 1, 'status': 'completed',
           'conclusion': 'failure' if original else 'success'}
    jobs = []
    for name, (job_id, steps) in P['REQUIRED_JOBS'].items():
        jobs.append({'id': job_id, 'name': 'artwork / ' + name if original else name,
                     'status': 'completed', 'conclusion': 'success', 'run_id': run_id,
                     'run_attempt': 1, 'head_sha': source, 'head_branch': branch,
                     'runner_id': 5,
                     'steps': [{'name': step, 'conclusion': 'success'} for step in steps]})
    artifacts = []
    for name, (artifact_id, digest) in P['ORIGINAL_ARTIFACTS'].items():
        artifacts.append({'id': artifact_id, 'name': name, 'digest': 'sha256:' + digest,
                          'expired': False, 'expires_at': '2027-01-11T00:00:00Z', 'size_in_bytes': 10,
                          'workflow_run': {'id': run_id, 'head_sha': source, 'head_branch': branch,
                                           'repository_id': P['REPO_ID'], 'head_repository_id': P['REPO_ID']}})
    return [run, {'total_count': len(jobs), 'jobs': jobs},
            {'total_count': len(artifacts), 'artifacts': artifacts}, run_id, NOW]


class ArtworkTests(unittest.TestCase):
    def test_exact_audit_additions_only(self):
        before = {'mobile/src/App.js': blob()}
        after = {**before, **{path: blob(sha) for path, sha in P['AUDIT_ADDITIONS'].items()}}
        self.assertEqual(P['changed_visual_paths'](before, after), [])
        for path, sha in P['AUDIT_ADDITIONS'].items():
            for changed in (blob('c' * 40), blob(sha, '100755')):
                self.assertIn(path, P['changed_visual_paths'](before, {**after, path: changed}))
            removed = dict(after)
            del removed[path]
            self.assertIn(path, P['changed_visual_paths'](after, removed))

    def test_conservative_all_tree_inputs(self):
        before = {'mobile/src/App.js': blob(), 'mobile/package-lock.json': blob(),
                  'mobile/assets/logo.png': blob(), 'mobile/app.json': blob(),
                  'mobile/ios/config': blob(), 'server/src/api.js': blob(),
                  'mobile/screenshots/check-parity.py': blob(),
                  '.github/workflows/app-store-screenshots.yml': blob(),
                  '.github/workflows/play-store-screenshots.yml': blob(),
                  P['ARTWORK_PATH']: blob(P['WRAPPER_TRANSITION'][0]),
                  'mobile/scripts/verify-store-build.py': blob()}
        after = {**before, P['ARTWORK_PATH']: blob(P['WRAPPER_TRANSITION'][1]),
                 'mobile/scripts/verify-store-build.py': blob(CANDIDATE),
                 'mobile/scripts/plan-store-artwork.py': blob()}
        self.assertEqual(P['changed_visual_paths'](before, after), [])
        for path in before:
            if path not in P['RELEASE_ONLY']:
                with self.subTest(path=path):
                    changed = dict(after)
                    changed[path] = blob('c' * 40)
                    self.assertIn(path, P['changed_visual_paths'](before, changed))
            deleted = dict(after)
            del deleted[path]
            self.assertIn(path, P['changed_visual_paths'](before, deleted))
        for path in ('mobile/src/New.js', 'mobile/plugins/new.js', 'mobile/scripts/unknown.py',
                     'new.png', 'package-lock.json'):
            self.assertIn(path, P['changed_visual_paths'](before, {**after, path: blob()}))
        modified = {**after, 'mobile/scripts/verify-store-build.py': blob(CANDIDATE, '100755')}
        self.assertIn('mobile/scripts/verify-store-build.py', P['changed_visual_paths'](before, modified))
        self.assertIn('mobile/scripts/plan-store-artwork.py',
                      P['changed_visual_paths'](after, {**after, 'mobile/scripts/plan-store-artwork.py': blob(CANDIDATE)}))
        with self.assertRaises(P['Ineligible']):
            P['changed_visual_paths']({}, after)

    def test_tree_parser_and_ancestry(self):
        g = P['tree'].__globals__
        with patch.dict(g, {'git': lambda *args: b'100644 blob '+OTHER.encode()+b'\tApp.js\0'}):
            self.assertEqual(P['tree'](SOURCE), {'App.js': blob()})
        for raw in (b'', b'not terminated', b'100644 blob '+OTHER.encode()+b'\tA\0'+
                    b'100644 blob '+OTHER.encode()+b'\tA\0'):
            with patch.dict(g, {'git': lambda *args: raw}):
                with self.assertRaises((ValueError, KeyError)):
                    P['tree'](SOURCE)
        with patch.dict(g, {'git': lambda *args: (_ for _ in ()).throw(subprocess.CalledProcessError(1, 'git'))}):
            with self.assertRaises(subprocess.CalledProcessError):
                P['equivalent'](SOURCE, CANDIDATE)

    def test_original_and_future_fresh_capture(self):
        for original in (True, False):
            args = fixture(original)
            revision, evidence = P['verify_run'](*args)
            self.assertEqual(revision, SOURCE if original else OTHER)
            self.assertEqual(set(evidence), set(P['ORIGINAL_ARTIFACTS']))

    def test_invalid_run_and_jobs(self):
        for original in (True, False):
            for field, value in (('event', 'pull_request'), ('run_attempt', 2), ('workflow_id', 777),
                                 ('status', 'in_progress'), ('head_branch', 'main'),
                                 ('head_repository', {'id': 2}), ('repository', {'id': 2}),
                                 ('conclusion', 'cancelled'), ('path', 'other')):
                args = fixture(original)
                args[0][field] = value
                with self.subTest(original=original, field=field), self.assertRaises(P['Ineligible']):
                    P['verify_run'](*args)
            for i in range(3):
                for field, value in (('conclusion', 'skipped'), ('conclusion', 'cancelled'),
                                     ('runner_id', 0), ('head_sha', CANDIDATE), ('run_id', 0),
                                     ('run_attempt', 2), ('steps', [])):
                    args = fixture(original)
                    args[1]['jobs'][i][field] = value
                    with self.subTest(job=i, field=field), self.assertRaises(P['Ineligible']):
                        P['verify_run'](*args)
            args = fixture(original)
            args[1]['total_count'] += 1
            with self.assertRaises(P['Ineligible']):
                P['verify_run'](*args)
        args = fixture()
        args[0]['head_sha'] = OTHER
        with self.assertRaises(P['Ineligible']):
            P['verify_run'](*args)

    def test_invalid_artifacts(self):
        for i in range(5):
            for field, value in (('expired', True), ('expires_at', '2026-12-29T00:00:00Z'),
                                 ('size_in_bytes', 0), ('digest', 'sha256:' + '0'*64),
                                 ('id', 0), ('workflow_run', {}), ('name', 'wrong')):
                args = fixture()
                args[2]['artifacts'][i][field] = value
                with self.subTest(artifact=i, field=field), self.assertRaises(P['Ineligible']):
                    P['verify_run'](*args)
        args = fixture()
        args[2]['total_count'] += 1
        with self.assertRaises(P['Ineligible']):
            P['verify_run'](*args)

    def test_choose_only_complete_direct_evidence(self):
        args = fixture()
        g = P['choose'].__globals__
        run_id = args[3]
        base = 'actions/runs/' + str(run_id)
        responses = {base: args[0], base+'/jobs?per_page=100': args[1],
                     base+'/artifacts?per_page=100': args[2]}
        with patch.dict(g, {'candidates': lambda: iter([run_id]),
                            'github_json': responses.__getitem__, 'equivalent': lambda *args: None}):
            self.assertEqual(P['choose'](CANDIDATE, 999, NOW)[:2], (run_id, SOURCE))
            self.assertIsNone(P['choose'](CANDIDATE, run_id, NOW))
            responses[base+'/jobs?per_page=100']['jobs'][0]['conclusion'] = 'skipped'
            self.assertIsNone(P['choose'](CANDIDATE, 999, NOW))
        with patch.dict(g, {'candidates': lambda: iter([run_id]),
                            'github_json': lambda path: (_ for _ in ()).throw(OSError('unavailable'))}):
            self.assertIsNone(P['choose'](CANDIDATE, 999, NOW))

    def test_aggregate_gate_truth_table(self):
        states = ('success', 'failure', 'cancelled', 'skipped', '')
        allowed = []
        for plan, mode, apple, google, compare, receipt in itertools.product(
                states, ('reuse', 'fresh', ''), states, states, states, (True, False)):
            env = {'PLAN': plan, 'MODE': mode, 'APPLE': apple, 'GOOGLE': google,
                   'COMPARE': compare, 'SOURCE_RUN': '123' if receipt else '',
                   'SOURCE_REVISION': SOURCE if receipt else ''}
            if P['valid_gate'](env):
                allowed.append((plan, mode, apple, google, compare, receipt))
        self.assertCountEqual(allowed, [
            ('success', 'reuse', 'skipped', 'skipped', 'skipped', True),
            ('success', 'fresh', 'success', 'success', 'success', False),
        ])
        env = {'PLAN': 'success', 'MODE': 'reuse', 'APPLE': 'skipped', 'GOOGLE': 'skipped',
               'COMPARE': 'skipped', 'SOURCE_RUN': '1', 'SOURCE_REVISION': 'not-a-sha'}
        self.assertFalse(P['valid_gate'](env))


if __name__ == '__main__':
    unittest.main()
