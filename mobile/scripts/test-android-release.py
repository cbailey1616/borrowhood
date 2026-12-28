"""Check Android numbering and paired EAS build verification using local fixtures."""
import json
from pathlib import Path
import runpy
import shutil
from tempfile import TemporaryDirectory
import unittest

HERE = Path(__file__).resolve().parent
prepare = runpy.run_path(str(HERE / 'prepare-android-release.py'))['prepare']


verify = runpy.run_path(str(HERE / 'verify-store-build.py'))['verify']


class ReleaseTest(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        for filename in ('app.json', 'eas.json'):
            shutil.copyfile(HERE.parent / filename, self.root / filename)
        self.app = self.root / 'app.json'
        self.current = json.loads(self.app.read_text())['expo']['android']['versionCode']

    def test_auto_respects_highest_even_when_history_is_unordered(self):
        app = json.loads(self.app.read_text())
        history = [{'appBuildVersion': str(self.current + 2)}, {'appBuildVersion': None}, {'appBuildVersion': 1}]
        self.assertEqual(prepare(self.root, 'auto', history), self.current + 3)
        app['expo']['android']['versionCode'] += 3
        self.assertEqual(json.loads(self.app.read_text()), app)

    def test_newer_local_code_and_explicit_code(self):
        self.assertEqual(prepare(self.root, 'auto', [{'appBuildVersion': '1'}]), self.current + 1)
        self.assertEqual(prepare(self.root, str(self.current + 5), [{'appBuildVersion': 1}]), self.current + 5)

    def test_stale_or_unverifiable_codes_cannot_change_files(self):
        for requested, history in [('auto', []), ('auto', [{}]), ('auto', [{'appBuildVersion': 'unknown'}]),
                                   ('auto', [{'appBuildVersion': 2100000000}]), ('01', [{'appBuildVersion': 1}]),
                                   ('2', [{'appBuildVersion': 2}]), ('-1', [{'appBuildVersion': 1}])]:
            before = self.app.read_bytes()
            with self.assertRaises(ValueError):
                prepare(self.root, requested, history)
            self.assertEqual(before, self.app.read_bytes())

    def test_rejects_wrong_package(self):
        self.app.write_text(self.app.read_text().replace('com.borrowhood.app', 'org.example.unrelated'))
        with self.assertRaises(ValueError):
            prepare(self.root, 'auto', [{'appBuildVersion': 1}])


    def test_exact_finished_build_for_each_platform(self):
        expo = json.loads(self.app.read_text())['expo']
        build_id = '12345678-1234-1234-1234-123456789abc'
        for platform, key in (('android', 'versionCode'), ('ios', 'buildNumber')):
            version = str(expo[platform][key])
            build = dict(id=build_id, platform=platform.upper(), status='FINISHED',
                         buildProfile='testflight' if platform == 'ios' else 'android-store',
                         distribution='STORE', gitCommitHash='a' * 40,
                         appBuildVersion=version, appVersion=expo['version'],
                         app={'id': expo['extra']['eas']['projectId'], 'slug': expo['slug'],
                              'ownerAccount': {'name': expo['owner']}},
                         appIdentifier=expo[platform]['bundleIdentifier' if platform == 'ios' else 'package'],
                         artifacts={'applicationArchiveUrl': 'https://example.org/artifact?secret=private'})
            link = verify(platform, [build], expo, build_id, 'a' * 40)
            self.assertIn(build_id, link)
            self.assertIn(f'{platform} build {version}', link)
            self.assertNotIn('secret', link)
            for change in (dict(id='bad'), dict(id=build_id[:-1] + '0'), dict(project={'id': 'wrong'}),
                           dict(app={**build['app'], 'id': 'wrong'}), dict(appIdentifier='wrong'),
                           dict(status='IN_PROGRESS'), dict(artifacts={}), dict(appBuildVersion='0'),
                           dict(platform='another'), dict(appVersion='0.0.1'), dict(distribution='INTERNAL'),
                           dict(buildProfile='preview'), dict(gitCommitHash='b' * 40)):
                with self.assertRaises(ValueError):
                    verify(platform, {**build, **change}, expo, build_id, 'a' * 40)
            for result in ([], [build, build]):
                with self.assertRaises(ValueError):
                    verify(platform, result, expo, build_id)


if __name__ == '__main__':
    unittest.main()
