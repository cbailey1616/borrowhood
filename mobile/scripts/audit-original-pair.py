"""Read-only audit of the two already signed Borrowhood test artifacts.

Only the exact existing artifact IDs, original input archive and signed bytes
are used. No build, signing, Play auth, submission or store edit is performed.
"""
import hashlib
import json
import os
from pathlib import Path
import re
import runpy
import ssl
import subprocess
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile

HERE = Path(__file__).resolve().parent
MOBILE = HERE.parent
RECOVERY = runpy.run_path(str(HERE / 'recover-test-pair.py'))
BUNDLE = runpy.run_path(str(HERE / 'download-eas-bundle.py'))
REVIEWED_PARENT = 'bb69b9697a26e4d8e9ea845cb4006650c0e3770a'
RECOVERY_HEAD = 'f5ab3aa763c9cc332b49c3104b6f5ddce3ba18b9'
MIN_VISIBLE_SUBMISSIONS = 252  # authenticated Dec 30 terminal UI count
ANDROID = BUNDLE['ANDROID']
FIELDS, ONE = BUNDLE['fields'], BUNDLE['one']
REQUIRE = RECOVERY['require']
IDS = RECOVERY['IDS']


def inputs():
    REQUIRE(os.environ['GITHUB_REPOSITORY'] == RECOVERY['REPO']
            and os.environ['GITHUB_EVENT_NAME'] == 'push'
            and os.environ['GITHUB_REF'] == 'refs/heads/release/paired-mobile'
            and os.environ['GITHUB_RUN_ATTEMPT'] == '1',
            'Unexpected audit invocation')
    head = subprocess.check_output(['git', 'rev-parse', 'HEAD'], text=True).strip()
    parent = subprocess.check_output(['git', 'rev-parse', 'HEAD^'], text=True).strip()
    REQUIRE(head == os.environ['GITHUB_SHA'] and parent == REVIEWED_PARENT,
            'Audit checkout differs from the approved review change')
    gh = RECOVERY['github_json']
    REQUIRE(gh('git/ref/heads/' + RECOVERY['ORIGINAL_REF'])['object']['sha']
            == RECOVERY['REVISION']
            and gh('git/ref/heads/' + RECOVERY['RECOVERY_REF'])['object']['sha']
            == RECOVERY_HEAD, 'Original signed or recovery ref changed')
    base = 'actions/runs/'
    original = base + str(RECOVERY['ORIGINAL_RUN'])
    RECOVERY['verify_original'](
        gh(original), gh(original + '/jobs?per_page=100'),
        gh(original + '/artifacts?per_page=100'), gh(base + '52161203858'),
        gh(base + '52209878518'), gh(base + '52209878518/jobs?per_page=100'))
    with TemporaryDirectory(dir=os.environ['RUNNER_TEMP']) as temp:
        archive = Path(temp) / 'paired-build-inputs.zip'
        with archive.open('xb') as output:
            subprocess.run(
                ['gh', 'api', f"repos/{RECOVERY['REPO']}/actions/artifacts/{RECOVERY['INPUT_ID']}/zip"],
                stdout=output, stderr=subprocess.DEVNULL, check=True, timeout=90)
        RECOVERY['restore_inputs'](archive)
    print('Original QA, signed iOS audit and digest-pinned versioned inputs verified.')


def attributes(element):
    result = {}
    for kind, attr in FIELDS(element):
        if kind == 4:
            parts = list(FIELDS(attr))
            attrs = dict(parts)
            if len(attrs) != len(parts):
                raise ValueError('Duplicate attribute field')
            key = (attrs.get(1, b''), attrs[2])
            if key in result:
                raise ValueError('Duplicate manifest attribute')
            result[key] = attrs
    return result


def integer_attr(attr):
    values = []
    if attr.get(3):
        raw = attr[3]
        if not re.fullmatch(rb'[0-9]+', raw):
            raise ValueError('Unexpected nonnumeric SDK')
        values.append(int(raw))
    if 6 in attr:
        primitive = ONE(attr[6], 7)
        typed, = (value for key, value in FIELDS(primitive) if key in (6, 7))
        if type(typed) is not int:
            raise ValueError('Unexpected SDK primitive')
        values.append(typed)
    value, = set(values)
    if not 1 <= value <= 1000:
        raise ValueError('Invalid target SDK')
    return value


def string_attr(attr):
    values = []
    if attr.get(3):
        values.append(attr[3])
    if 6 in attr:
        typed, = (value for key, value in FIELDS(attr[6]) if key in (2, 3))
        values.append(ONE(typed, 1))
    value, = set(values)
    return value.decode('utf-8')


def manifest_details(data):
    root = ONE(data, 1)
    if ONE(root, 3) != b'manifest':
        raise ValueError('Unexpected manifest root')
    attributes(root)
    sdk = []
    contacts = False
    for kind, child in FIELDS(root):
        if kind != 5:
            continue
        parts = list(FIELDS(child))
        elements = [value for key, value in parts if key == 1]
        if not elements:
            if len(parts) != 1 or parts[0][0] != 2:
                raise ValueError('Unexpected manifest child')
            continue
        element, = elements
        name = ONE(element, 3)
        if name == b'uses-sdk':
            attrs = attributes(element)
            key = (ANDROID, b'targetSdkVersion')
            sdk.append(integer_attr(attrs[key]) if key in attrs else None)
        elif name == b'uses-permission' or name.startswith(b'uses-permission-sdk-'):
            attrs = attributes(element)
            permission = string_attr(attrs[ANDROID, b'name'])
            contacts |= permission == 'android.permission.READ_CONTACTS'
    if len(sdk) > 1:
        raise ValueError('Ambiguous uses-sdk')
    return (sdk[0] if sdk else None), contacts


def signed_manifest(path):
    with ZipFile(path) as archive:
        names = [name for name in archive.namelist()
                 if re.fullmatch(r'[^/]+/manifest/AndroidManifest\.xml', name)]
        if BUNDLE['BASE_MANIFEST'] not in names or len(names) != len(set(names)):
            raise ValueError('Missing or duplicate bundle manifests')
        details = {}
        for name in names:
            if not 0 < archive.getinfo(name).file_size <= 8 * 1024 * 1024:
                raise ValueError('Unexpected manifest size')
            details[name] = manifest_details(archive.read(name))
        target = details[BUNDLE['BASE_MANIFEST']][0]
        if target is None or any(sdk not in (None, target) for sdk, _ in details.values()):
            raise ValueError('Missing or conflicting target SDK')
        return target, any(contacts for _, contacts in details.values())


def fingerprint(output):
    """Keytool outputs the verified archive signer first, then its chain."""
    signers = re.findall(r'^Signer #([0-9]+):\s*$', output, re.MULTILINE)
    if signers != ['1']:
        raise ValueError('Expected one archive signer')
    certificates = re.findall(
        r'-----BEGIN CERTIFICATE-----\s+[^-]+?-----END CERTIFICATE-----',
        output)
    if not certificates:
        raise ValueError('Missing signer certificate')
    der = ssl.PEM_cert_to_DER_cert(certificates[0])
    return hashlib.sha256(der).hexdigest().upper()


def config():
    return RECOVERY['versioned_inputs'](
        json.loads((MOBILE / 'app.json').read_text()),
        json.loads((MOBILE / 'eas.json').read_text()))


def get_build(platform, cfg):
    raw = subprocess.check_output(['eas', 'build:view', IDS[platform], '--json'],
                                  cwd=MOBILE, stderr=subprocess.DEVNULL, timeout=90)
    return RECOVERY['verify_build'](platform, json.loads(raw), cfg)


def bundle():
    build = get_build('android', config())
    print('Authenticated exact Android 14 source and signed build metadata.')
    with TemporaryDirectory(dir=os.environ['RUNNER_TEMP']) as temp:
        root = Path(temp)
        result = root / 'finished-build.json'
        result.write_text(json.dumps(build))
        (root / 'build-result.json').write_text(json.dumps({'id': IDS['android']}))
        path = root / 'borrowhood.aab'
        BUNDLE['main'](result, path, RECOVERY['REVISION'])
        target, contacts = signed_manifest(path)
        output = subprocess.check_output(
            ['keytool', '-J-Duser.language=en', '-J-Duser.country=US',
             '-printcert', '-jarfile', str(path), '-rfc'],
            stderr=subprocess.DEVNULL, text=True, timeout=180)
        signer = fingerprint(output)
        with path.open('rb') as stream:
            digest = hashlib.file_digest(stream, 'sha256').hexdigest()
        print(json.dumps({
            'androidAabAudit': 'verified', 'package': RECOVERY['PACKAGE'],
            'versionCode': 14, 'buildId': IDS['android'], 'source': RECOVERY['REVISION'],
            'sha256': digest, 'signerCertificateSha256': signer,
            'targetSdkVersion': target, 'readContactsDeclared': contacts,
        }, sort_keys=True))
    # Raw metadata (including signed URL) and signed bytes removed locally.


def check_history(read, identities):
    platforms = ('android', 'ios')
    project = RECOVERY['PROJECT']
    history = read('builds')
    items = history['builds']
    REQUIRE(history['id'] == project and isinstance(items, list) and 0 < len(items) <= 50
            and len({b['id'] for b in items}) == len(items), 'Invalid Expo build history')
    for platform in platforms:
        platform_builds = [b for b in items if b['platform'].lower() == platform]
        REQUIRE(platform_builds and platform_builds[0]['id'] == IDS[platform]
                and [b['id'] for b in platform_builds
                     if str(b['appBuildVersion']) == RECOVERY['VERSIONS'][platform]]
                == [IDS[platform]], 'Unexpected latest/duplicate build')
        link = read('build-submissions', IDS[platform])
        REQUIRE(link['id'] == IDS[platform] and link['submissions'] == [],
                'Build already has a submission')
    seen = set()
    for offset in range(0, 1000, 50):
        page = read('submissions', offset)
        records = page['submissions']
        REQUIRE(page['id'] == project and isinstance(records, list) and len(records) <= 50,
                'Invalid Expo submission history')
        for item in records:
            REQUIRE(item['id'] not in seen, 'Expo history pagination inconsistent')
            seen.add(item['id'])
        RECOVERY['verify_history'](records, identities, platforms)
        if len(records) < 50:
            REQUIRE(len(seen) >= MIN_VISIBLE_SUBMISSIONS, 'History shorter than authenticated UI evidence')
            REQUIRE(offset + 50 < 1000, 'Cannot confirm terminal history page')
            after = read('submissions', offset + 50)
            REQUIRE(after['id'] == project and after['submissions'] == [],
                    'Unexpected records after terminal history page')
            return len(seen)
    raise ValueError('Expo history exceeds safe pagination limit')


def history():
    cfg = config()
    identities = {platform: get_build(platform, cfg) for platform in ('android', 'ios')}
    count = check_history(RECOVERY['expo_read'], identities)
    print(json.dumps({'expoPairHistory': 'verified_no_conflicts',
                      'checkedSubmissions': count, 'buildIds': IDS}, sort_keys=True))


if __name__ == '__main__':
    mode = sys.argv[1]
    try:
        {'inputs': inputs, 'bundle': bundle, 'history': history}[mode]()
    except Exception:
        # Do not log API errors, credentials, raw metadata or signed archive URLs.
        raise SystemExit(f'Original pair verification stopped during {mode}.') from None

