"""Offline tests for exact-build selection, AAB metadata and JAR signatures."""
from contextlib import redirect_stdout
import io
import json
import os
from pathlib import Path
import runpy
import subprocess
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
from zipfile import ZipFile

HERE = Path(__file__).resolve().parent
helper = runpy.run_path(str(HERE / 'download-eas-bundle.py'))
ID = '12345678-1234-1234-1234-123456789abc'
SHA = 'c' * 40
URL = 'https://expo.dev/artifacts/eas/fixture.aab?signature=private'


def field(key, value):
    # The synthetic manifest uses short labels and single-byte version codes.
    return bytes([key * 8 + 2, len(value)]) + value


def manifest(package=b'com.borrowhood.app', code=14, raw=b''):
    pkg = field(2, b'package') + field(3, package)
    version = field(1, helper['ANDROID']) + field(2, b'versionCode')
    if code is not None:
        version += field(6, field(7, bytes([48, code])))
    if raw:
        version += field(3, raw)
    return field(1, field(3, b'manifest') + field(4, pkg) + field(4, version))


def bundle(path, data):
    with ZipFile(path, 'w') as archive:
        archive.writestr('BundleConfig.pb', b'test')
        archive.writestr('base/dex/classes.dex', b'dex')
        archive.writestr(helper['BASE_MANIFEST'], data)


class BundleTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        temp = TemporaryDirectory()
        cls.addClassCleanup(temp.cleanup)
        root = Path(temp.name)
        cls.signed = root / 'test.aab'
        bundle(cls.signed, manifest())
        # Disposable test certificate only. No Play or EAS credentials needed.
        config = ['-keystore', root / 'fixture.p12', '-storepass', 'fixture']
        subprocess.run(['keytool', '-genkeypair', *config, '-keyalg', 'EC',
                        '-alias', 'test', '-dname', 'CN=fixture'], check=True, capture_output=True)
        subprocess.run(['jarsigner', *config, cls.signed, 'test'], check=True, capture_output=True)

    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.output = self.root / 'ready.aab'
        self.result = self.root / 'finished-build.json'
        (self.root / 'build-result.json').write_text(json.dumps({'id': ID}))
        self.build = dict(id=ID, platform='ANDROID', status='FINISHED', distribution='STORE',
                          project={'id': helper['PROJECT']}, gitCommitHash=SHA, buildProfile='android-store',
                          appVersion='1.0.0', appBuildVersion='14', artifacts={'applicationArchiveUrl': URL})
        self.main = helper['main']
        scripts = self.root / 'scripts'
        scripts.mkdir()
        (scripts / 'verify-store-build.py').write_bytes((HERE / 'verify-store-build.py').read_bytes())
        (self.root / 'app.json').write_text(json.dumps({'expo': {
            'owner': 'example', 'slug': 'borrowhood', 'version': '1.0.0',
            'android': {'package': 'com.borrowhood.app', 'versionCode': 14},
            'extra': {'eas': {'projectId': helper['PROJECT']}},
        }}))
        self.enterContext(patch.dict(self.main.__globals__, {'HERE': scripts}))
        self.enterContext(patch.dict(os.environ, {'GITHUB_SHA': SHA}))

    def test_download_exact_signed_bundle(self):
        self.result.write_text(json.dumps([self.build]))
        with patch('urllib.request.OpenerDirector.open', return_value=io.BytesIO(self.signed.read_bytes())) as get:
            with redirect_stdout(io.StringIO()) as report:
                self.main(self.result, self.output)
        self.assertEqual(get.call_args.args[0].full_url, URL)
        self.assertEqual(self.output.read_bytes(), self.signed.read_bytes())
        self.assertIn(ID, report.getvalue())
        self.assertNotIn('private', report.getvalue())

    def test_rejects_wrong_build_before_fetch(self):
        with patch('urllib.request.OpenerDirector.open') as get:
            for delta in (dict(id=ID[:-1] + '0'), dict(project={'id': 'other'}), dict(appBuildVersion='15'),
                          dict(platform='IOS'), dict(status='ERRORED'), dict(gitCommitHash='d' * 40),
                          dict(artifacts={'buildUrl': URL.replace('https:', 'http:')}),
                          dict(artifacts={'buildUrl': URL.replace('.aab', '.apk')})):
                self.result.write_text(json.dumps({**self.build, **delta}))
                with self.assertRaises(SystemExit):
                    self.main(self.result, self.output)
            get.assert_not_called()
            self.assertFalse(self.output.exists())

    def test_error_does_not_expose_signed_url_or_leave_partial_file(self):
        self.result.write_text(json.dumps(self.build))
        with patch('urllib.request.OpenerDirector.open', side_effect=OSError(URL)):
            with self.assertRaises(SystemExit) as exc:
                self.main(self.result, self.output)
        self.assertNotIn('private', str(exc.exception))
        self.assertFalse(self.output.exists())

    def test_manifest_compiled_and_raw(self):
        for code, raw in [(14, b''), (None, b'14'), (14, b'14')]:
            self.assertEqual(helper['manifest_identity'](manifest(code=code, raw=raw)), ('com.borrowhood.app', 14))
        with self.assertRaises(ValueError):
            helper['manifest_identity'](manifest(raw=b'12'))

    def test_bad_archive_or_identity(self):
        with ZipFile(self.output, 'w') as apk:
            apk.writestr('AndroidManifest.xml', b'apk')
        with self.assertRaises(ValueError):
            helper['check_bundle'](self.output, 14)
        for data in (manifest(code=12), manifest(package=b'org.example.app'), manifest()):
            bundle(self.output, data)
            with self.assertRaises(ValueError):
                helper['check_bundle'](self.output, 14)

    def test_unsigned_appended_entry_fails(self):
        self.output.write_bytes(self.signed.read_bytes())
        with ZipFile(self.output, 'a') as archive:
            archive.writestr('base/assets/unexpected.txt', b'unsigned')
        with self.assertRaises(ValueError):
            helper['check_bundle'](self.output, 14)


if __name__ == '__main__':
    unittest.main()
