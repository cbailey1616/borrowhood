"""Synthetic evidence only; no credentials, network or signed app downloads."""
import base64
import hashlib
from pathlib import Path
import runpy
import shutil
import subprocess
from tempfile import TemporaryDirectory
import unittest
from zipfile import ZipFile

HERE = Path(__file__).resolve().parent
AUDIT = runpy.run_path(str(HERE / 'audit-original-pair.py'))
ANDROID = AUDIT['ANDROID']
IDS = AUDIT['IDS']
RECOVERY = AUDIT['RECOVERY']


def varint(n):
    result = bytearray()
    while n > 127:
        result.append((n & 127) | 128)
        n >>= 7
    return bytes(result) + bytes([n])


def field(key, value):
    if isinstance(value, int):
        return varint(key * 8) + varint(value)
    return varint(key * 8 + 2) + varint(len(value)) + value


def node(name, *attrs, children=()):
    element = field(3, name) + b''.join(field(4, a) for a in attrs)
    return field(1, element + b''.join(field(5, child) for child in children))


def attr(name, raw=None, compiled=None):
    return (field(1, ANDROID) + field(2, name)
            + (field(3, raw) if raw is not None else b'')
            + (field(6, compiled) if compiled is not None else b''))


def sdk(raw=b'36', typed=36):
    return node(b'uses-sdk', attr(b'targetSdkVersion', raw,
                                 field(7, field(6, typed)) if typed is not None else None))


def permission(name=b'android.permission.READ_CONTACTS', *, typed=False,
               tag=b'uses-permission'):
    return node(tag, attr(b'name', None if typed else name,
                          field(2, field(1, name)) if typed else None))


class ManifestTests(unittest.TestCase):
    def test_exact_target_and_permissions(self):
        for target in (35, 36, 37, 128):
            for kind in ('raw', 'typed', 'both'):
                with self.subTest(target=target, kind=kind):
                    value = sdk(None if kind == 'typed' else str(target).encode(),
                                None if kind == 'raw' else target)
                    self.assertEqual(AUDIT['manifest_details'](node(
                        b'manifest', children=[value, permission(typed=True)])), (target, True))
        self.assertEqual(AUDIT['manifest_details'](node(
            b'manifest', children=[sdk(), permission(b'android.permission.CAMERA')]) ), (36, False))
        self.assertEqual(AUDIT['manifest_details'](node(
            b'manifest', children=[sdk(), permission(tag=b'uses-permission-sdk-23')])), (36, True))

    def test_fail_closed(self):
        for children in ([sdk(b'37', 36)], [sdk(), sdk()], [sdk(b'preview', None)],
                         [sdk(b'0', None)], [sdk(), node(b'uses-permission')]):
            with self.subTest(children=children):
                with self.assertRaises((KeyError, ValueError)):
                    AUDIT['manifest_details'](node(b'manifest', children=children))

    def test_signed_module_manifests(self):
        with TemporaryDirectory() as temp:
            path = Path(temp) / 'fixture.aab'
            for base, feature, expect in (
                (node(b'manifest', children=[sdk()]), node(b'manifest', children=[permission()]), (36, True)),
                (node(b'manifest', children=[sdk()]), node(b'manifest'), (36, False)),
                (node(b'manifest'), node(b'manifest'), None),
                (node(b'manifest', children=[sdk()]), node(b'manifest', children=[sdk(b'37', 37)]), None),
            ):
                with ZipFile(path, 'w') as archive:
                    archive.writestr('base/manifest/AndroidManifest.xml', base)
                    archive.writestr('feature/manifest/AndroidManifest.xml', feature)
                if expect is None:
                    with self.assertRaises(ValueError):
                        AUDIT['signed_manifest'](path)
                else:
                    self.assertEqual(AUDIT['signed_manifest'](path), expect)


class SignerTests(unittest.TestCase):
    def test_one_signer_leaf(self):
        def pem(value):
            return ('-----BEGIN CERTIFICATE-----\n' + base64.b64encode(value).decode()
                    + '\n-----END CERTIFICATE-----\n')
        output = 'Signer #1:\n\nCertificate #1:\n' + pem(b'leaf') + 'Certificate #2:\n' + pem(b'chain')
        self.assertEqual(AUDIT['fingerprint'](output), hashlib.sha256(b'leaf').hexdigest().upper())
        for bad in ('', pem(b'leaf'), 'Signer #1:\n', output + 'Signer #2:\n' + pem(b'other')):
            with self.assertRaises(ValueError):
                AUDIT['fingerprint'](bad)

    @unittest.skipUnless(shutil.which('jarsigner') and shutil.which('keytool'), 'JDK required')
    def test_real_signed_fixture_leaf(self):
        with TemporaryDirectory() as temp:
            root = Path(temp)
            archive = root / 'fixture.jar'
            with ZipFile(archive, 'w') as jar:
                jar.writestr('signed.txt', b'fixture only')
            key = ['-keystore', str(root / 'key.p12'), '-storepass', 'fixture']
            subprocess.run(['keytool', '-genkeypair', *key, '-keyalg', 'EC', '-alias', 'test',
                            '-dname', 'CN=fixture'], check=True, capture_output=True)
            subprocess.run(['jarsigner', *key, str(archive), 'test'], check=True, capture_output=True)
            real = subprocess.check_output(['keytool', '-J-Duser.language=en', '-J-Duser.country=US',
                                          '-printcert', '-jarfile', str(archive), '-rfc'],
                                         stderr=subprocess.DEVNULL, text=True)
            der = subprocess.check_output(['keytool', '-exportcert', *key, '-alias', 'test'],
                                          stderr=subprocess.DEVNULL)
            self.assertEqual(AUDIT['fingerprint'](real), hashlib.sha256(der).hexdigest().upper())


class HistoryTests(unittest.TestCase):
    def setUp(self):
        self.project = RECOVERY['PROJECT']
        self.identities = {p: {'createdAt': '2026-12-28T00:00:00Z'} for p in IDS}
        self.records = [{
            'id': f'record-{n}', 'platform': 'IOS', 'createdAt': '2026-12-25T00:00:00Z',
            'submittedBuild': {'id': f'old-{n}', 'appBuildVersion': '323'},
        } for n in range(252)]
        self.links = {p: [] for p in IDS}
        self.builds = [{'id': IDS[p], 'platform': p, 'appBuildVersion': RECOVERY['VERSIONS'][p]}
                       for p in IDS]
        self.extra_after_terminal = False

    def read(self, mode, arg=None):
        if mode == 'builds':
            return {'id': self.project, 'builds': self.builds}
        if mode == 'build-submissions':
            p, = (p for p, value in IDS.items() if value == arg)
            return {'id': arg, 'submissions': self.links[p]}
        if mode == 'submissions':
            return {'id': self.project, 'submissions':
                    self.records[arg:arg + 50] if not (self.extra_after_terminal and arg == 300)
                    else [self.records[0]]}
        raise ValueError('Unexpected request')

    def test_complete_history(self):
        self.assertEqual(AUDIT['check_history'](self.read, self.identities), 252)

    def test_truncated_history(self):
        original = self.records
        for count in range(252):
            self.records = original[:count]
            with self.assertRaises(ValueError):
                AUDIT['check_history'](self.read, self.identities)

    def test_conflicts(self):
        original = self.records[0]
        for build in ({'id': IDS['ios'], 'appBuildVersion': '323'},
                      {'id': 'other-build', 'appBuildVersion': '324'}):
            self.records[0] = {**original, 'submittedBuild': build}
            with self.assertRaises(ValueError):
                AUDIT['check_history'](self.read, self.identities)
        self.records[0] = original
        self.extra_after_terminal = True
        with self.assertRaises(ValueError):
            AUDIT['check_history'](self.read, self.identities)
        self.extra_after_terminal = False
        self.records[51] = self.records[0]
        with self.assertRaises(ValueError):
            AUDIT['check_history'](self.read, self.identities)
        self.links['android'] = [{'id': 'duplicate'}]
        with self.assertRaises(ValueError):
            AUDIT['check_history'](self.read, self.identities)


if __name__ == '__main__':
    unittest.main()

