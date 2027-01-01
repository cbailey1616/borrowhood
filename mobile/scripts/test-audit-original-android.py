"""Offline fixtures for the new read-only, one-shot Android evidence job."""
import contextlib
import io
import json
from pathlib import Path
import runpy
from tempfile import TemporaryDirectory
import unittest
from zipfile import ZipFile

HERE = Path(__file__).resolve().parent
A = runpy.run_path(str(HERE / 'audit-original-android.py'))
F = runpy.run_path(str(HERE / 'test-audit-original-pair.py'))
field, node, attr, sdk, permission = (F[k] for k in ('field', 'node', 'attr', 'sdk', 'permission'))
ANDROID = A['ANDROID']
TEXT = field(2, b'\n   ') + field(3, field(1, 3) + field(2, 5))
NS = ANDROID.decode()


def manifest(*children):
    return node(b'manifest', children=children)


def xml(children, package='com.borrowhood.app'):
    return f'<manifest xmlns:android="{NS}" package="{package}">{children}</manifest>'.encode()


class ManifestTests(unittest.TestCase):
    def test_source_position_text_and_element(self):
        for target in (35, 36, 37):
            for raw, typed in ((str(target).encode(), target), (None, target), (str(target).encode(), None)):
                m = manifest(TEXT, sdk(raw, typed) + field(3, field(1, 4)), TEXT,
                             permission(typed=True), TEXT)
                self.assertEqual(A['wire_details'](m), (target, ['android.permission.READ_CONTACTS']))
        self.assertEqual(A['wire_details'](manifest(TEXT, sdk(), permission(b'android.permission.CAMERA'),
                                                     permission(tag=b'uses-permission-sdk-23'))),
                         (36, ['android.permission.CAMERA', 'android.permission.READ_CONTACTS']))

    def test_malformed_ambiguous_and_conflicting_wire(self):
        for children in (
            [sdk(b'37', 36)], [sdk(), sdk()], [sdk(b'preview', None)], [sdk(b'0', None)],
            [sdk(), node(b'uses-permission')], [sdk(), TEXT + field(1, field(3,b'uses-sdk'))],
            [sdk(), TEXT + field(3, field(1, 1))], [sdk(), field(3, field(1, 2))],
            [sdk(), field(2, 1)], [sdk(), node(b'uses-permission', attr(b'name', b'a'), attr(b'name', b'b'))],
            [node(b'uses-sdk', attr(b'targetSdkVersion', b'36', field(7, field(6, 36)) + field(2, field(1, b'36'))))],
            [node(b'uses-sdk', attr(b'targetSdkVersion', None, field(7, field(6, 36)+field(8, 1))))],
            [sdk(), node(b'uses-permission', attr(b'name', b'a', field(2, field(1,b'b'))))],
        ):
            with self.subTest(children=children), self.assertRaises((ValueError, TypeError, KeyError, IndexError)):
                A['wire_details'](manifest(*children))

    def test_decoded_xml_fail_closed(self):
        for data in (
            b'<!DOCTYPE manifest [<!ENTITY x "36">]><manifest/>',
            xml('<uses-sdk android:targetSdkVersion="36"/><uses-sdk/>'),
            xml('<uses-sdk android:targetSdkVersion="preview"/>'),
            xml('<uses-permission/>'),
            xml('<uses-sdk android:targetSdkVersion="36" android:targetSdkVersion="37"/>'),
            xml('', package='wrong.app'),
        ):
            with self.subTest(data=data), self.assertRaises((ValueError, SyntaxError)):
                A['xml_details'](data, True)

    def test_all_modules_agree_and_conflicts_fail(self):
        target = '<uses-sdk android:targetSdkVersion="36"/>'
        contacts = '<uses-permission-sdk-23 android:name="android.permission.READ_CONTACTS"/>'
        base = manifest(TEXT, sdk(), TEXT)
        extra = manifest(permission(tag=b'uses-permission-sdk-23'))
        with TemporaryDirectory() as tmp:
            path = Path(tmp) / 'fixture.aab'
            cases = [
                (base, extra, xml(target), xml(contacts), (36, True, 2)),
                (base, manifest(), xml(target), xml(''), (36, False, 2)),
                (base, extra, xml(target), xml(''), None),
                (base, manifest(sdk(b'37',37)), xml(target), xml('<uses-sdk android:targetSdkVersion="37"/>'), None),
                (base, extra, xml('<uses-sdk android:targetSdkVersion="37"/>'), xml(contacts), None),
                (manifest(), extra, xml(''), xml(contacts), None),
            ]
            for b, f, bx, fx, expected in cases:
                with ZipFile(path, 'w') as z:
                    z.writestr('base/manifest/AndroidManifest.xml', b)
                    z.writestr('feature/manifest/AndroidManifest.xml', f)
                with contextlib.redirect_stdout(io.StringIO()):
                    if expected is None:
                        with self.assertRaises(ValueError):
                            A['manifest_report'](path, {'base': bx, 'feature': fx}.__getitem__)
                    else:
                        self.assertEqual(A['manifest_report'](path, {'base': bx, 'feature': fx}.__getitem__), expected)
            with ZipFile(path, 'a') as z:
                import warnings
                with warnings.catch_warnings():
                    warnings.simplefilter('ignore', UserWarning)
                    z.writestr('feature/manifest/AndroidManifest.xml', extra)
            with self.assertRaises(ValueError):
                A['manifest_report'](path, {'base': xml(target), 'feature': xml(contacts)}.__getitem__)


class SafetyTests(unittest.TestCase):
    def test_approval_exact_parent_attempt_branch(self):
        head = 'a'*40
        env = {'GITHUB_REPOSITORY': A['RECOVERY']['REPO'],
               'GITHUB_REPOSITORY_ID': str(A['RECOVERY']['REPO_ID']), 'GITHUB_EVENT_NAME': 'push',
               'GITHUB_REF': A['REF'], 'GITHUB_RUN_ATTEMPT': '1', 'GITHUB_SHA': head}
        event = {'before': A['PARENT'], 'after': head}
        A['invocation'](env, event, head, A['PARENT'])
        for key in env:
            with self.subTest(key=key), self.assertRaises(ValueError):
                A['invocation']({**env, key:'wrong'}, event, head, A['PARENT'])
        for key in event:
            with self.assertRaises(ValueError):
                A['invocation'](env, {**event, key:'wrong'}, head, A['PARENT'])
        with self.assertRaises(ValueError):
            A['invocation'](env, event, head, '0'*40)

    def test_independent_results_even_after_stage_failure(self):
        def failure():
            raise ValueError('DO_NOT_LOG_private_url')
        for index in range(3):
            stages = [(name, failure if n == index else lambda: {'proof': True})
                      for n, name in enumerate(('archiveSha256','leafSigner','moduleManifests'))]
            stream = io.StringIO()
            with contextlib.redirect_stdout(stream), self.assertRaises(ValueError):
                A['independent_evidence'](stages)
            output = stream.getvalue()
            self.assertNotIn('DO_NOT_LOG', output)
            reports = [json.loads(line) for line in output.splitlines()]
            self.assertEqual([x['status'] for x in reports],
                             ['failed' if n==index else 'verified' for n in range(3)])
        stream = io.StringIO()
        with contextlib.redirect_stdout(stream):
            A['independent_evidence']([('allGood', lambda: {})])
        self.assertEqual(json.loads(stream.getvalue())['status'], 'verified')


if __name__ == '__main__':
    unittest.main()
