"""Fetch the freshly verified EAS build without logging its signed download URL."""
import json
import os
from pathlib import Path
import runpy
import subprocess
import sys
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit
from urllib.request import build_opener, HTTPRedirectHandler, Request
from zipfile import ZipFile

HERE = Path(__file__).resolve().parent
PACKAGE = 'com.borrowhood.app'
PROJECT = '7ac93977-f96c-4e47-a9c5-c1802b9ae3d5'
BASE_MANIFEST = 'base/manifest/AndroidManifest.xml'
ANDROID = b'http://schemas.android.com/apk/res/android'


# Read just the fields needed from AAPT2 Resources.proto. The base manifest in
# an app bundle is an XmlNode protobuf, unlike the binary XML inside an APK.
def fields(data):
    cursor = 0

    def varint():
        nonlocal cursor
        value = 0
        for shift in range(0, 70, 7):
            byte = data[cursor]
            cursor += 1
            value |= (byte & 127) << shift
            if byte < 128:
                return value
        raise ValueError('Invalid protobuf integer')

    while cursor < len(data):
        number, kind = divmod(varint(), 8)
        if not number or kind not in (0, 1, 2, 5):
            raise ValueError('Invalid protobuf field')
        if kind == 0:
            value = varint()
        else:
            length = varint() if kind == 2 else (8 if kind == 1 else 4)
            value = data[cursor:cursor + length]
            if len(value) != length:
                raise ValueError('Incomplete protobuf field')
            cursor += length
        yield number, value


def one(data, key):
    value, = (v for k, v in fields(data) if k == key)
    return value


def manifest_identity(data):
    element = one(data, 1)
    if one(element, 3) != b'manifest':
        raise ValueError('Invalid manifest root')
    attrs = {}
    for field, attr in fields(element):
        if field != 4:
            continue
        parts = dict(fields(attr))
        label = (parts.get(1, b''), parts[2])
        if label in attrs:
            raise ValueError('Duplicate manifest attribute')
        attrs[label] = parts
    package = attrs[b'', b'package'][3].decode()
    version = attrs[ANDROID, b'versionCode']
    # AAPT2 can omit the raw value in favor of Item.prim.int_decimal_value.
    codes = set()
    if version.get(3):
        codes.add(int(version[3]))
    if 6 in version:
        primitive = one(version[6], 7)
        code, = (v for k, v in fields(primitive) if k in (6, 7))
        codes.add(code)
    code, = codes
    return package, code


def check_bundle(path, expected_code):
    with ZipFile(path) as bundle:
        names = set(bundle.namelist())
        required = {'BundleConfig.pb', BASE_MANIFEST, 'base/dex/classes.dex'}
        if (len(names) != len(bundle.infolist()) or 'AndroidManifest.xml' in names
                or not required <= names or any(not bundle.getinfo(n).file_size for n in required)
                or bundle.getinfo(BASE_MANIFEST).file_size > 8 * 1024 * 1024):
            raise ValueError('Expected an Android App Bundle')
        if manifest_identity(bundle.read(BASE_MANIFEST)) != (PACKAGE, expected_code):
            raise ValueError('Unexpected Android package or version code')

    # Android upload certificates are normally self-signed. A strict check
    # also fails on partially signed archives, unlike the default mode.
    check = subprocess.run(
        ['jarsigner', '-J-Duser.language=en', '-J-Duser.country=US', '-verify', '-strict', str(path)],
        capture_output=True, timeout=180,
    )
    if check.returncode == 0 and b'jar verified.' in check.stdout:
        return
    if check.returncode == 4 and b'jar verified, with signer errors.' in check.stdout:
        errors = check.stdout.partition(b'Error:')[2].partition(b'Warning:')[0].strip().splitlines()
        if errors and all(b'certificate chain is invalid' in e or b'certificate is self-signed' in e for e in errors):
            return
    raise ValueError('AAB signature verification failed')


def secure_url(url):
    parts = urlsplit(url)
    if parts.scheme != 'https' or not parts.hostname or parts.username is not None:
        raise ValueError('Expected HTTPS')
    if parts.path.lower().endswith(('.apk', '.ipa')):
        raise ValueError('Wrong archive type')
    return url


class SecureRedirects(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return super().redirect_request(req, fp, code, msg, headers, secure_url(newurl))


def download(url, path):
    request = Request(secure_url(url), headers={'User-Agent': 'node-fetch/1.0 (+https://github.com/bitinn/node-fetch)'})
    with build_opener(SecureRedirects()).open(request, timeout=90) as response, path.open('xb') as out:
        while chunk := response.read(1024 * 1024):
            if out.tell() + len(chunk) > 512 * 1024 * 1024:
                raise ValueError('Unexpected archive size')
            out.write(chunk)


def main(result, output, expected_revision=None):
    stage = 'build identity'
    try:
        verifier = runpy.run_path(str(HERE / 'verify-store-build.py'))
        expo = json.loads((HERE.parent / 'app.json').read_text())['expo']
        expected = json.loads(result.with_name('build-result.json').read_text())['id']
        build = verifier['single_build'](json.loads(result.read_text()))
        revision = os.environ['GITHUB_SHA'] if expected_revision is None else expected_revision
        if not isinstance(revision, str) or len(revision) != 40 or any(c not in '0123456789abcdef' for c in revision):
            raise ValueError('Expected an exact source revision')
        verifier['verify']('android', build, expo, expected, revision)
        code = expo['android']['versionCode']
        if (expo['extra']['eas']['projectId'] != PROJECT or expo['android']['package'] != PACKAGE
                or type(code) is not int or not 0 < code <= 2100000000
                or output.suffix != '.aab' or output.exists()):
            raise ValueError('Unexpected release input')
        stage = 'download'
        with TemporaryDirectory(dir=output.parent) as temp:
            candidate = Path(temp) / 'candidate.aab'
            archive = build['artifacts']
            download(archive.get('applicationArchiveUrl') or archive['buildUrl'], candidate)
            stage = 'bundle identity and signature'
            check_bundle(candidate, code)
            # Publish only verified bytes, without replacing a previous build.
            os.link(candidate, output)
    except Exception:
        # No URL, remote error text, archive content or credential goes to CI.
        raise SystemExit(f'Android bundle check failed during {stage}.') from None
    print(f'Verified signed AAB for {PACKAGE}, version code {code}, EAS build {expected}.')


if __name__ == '__main__':
    main(Path(sys.argv[1]), Path(sys.argv[2]))
