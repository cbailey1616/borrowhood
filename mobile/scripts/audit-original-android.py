"""One narrowly scoped follow-up audit; never build, sign, upload or edit a store."""
import hashlib
import json
import os
from pathlib import Path
import re
import runpy
import subprocess
import sys
from tempfile import TemporaryDirectory
from xml.etree import ElementTree
from zipfile import ZipFile

HERE = Path(__file__).resolve().parent
ORIGINAL = runpy.run_path(str(HERE / 'audit-original-pair.py'))
RECOVERY, BUNDLE = ORIGINAL['RECOVERY'], ORIGINAL['BUNDLE']
MOBILE = HERE.parent
PARENT = '8b7210b9bd9a3b7ba69aca59de7dc1e435f5bf71'
WORKFLOW = '.github/workflows/original-android-evidence.yml'
REF = 'refs/heads/release/paired-mobile'
REQUIRE = RECOVERY['require']
ANDROID = BUNDLE['ANDROID']
NS = '{' + ANDROID.decode() + '}'
FIELDS, ONE = BUNDLE['fields'], BUNDLE['one']
BUNDLETOOL_URL = 'https://github.com/google/bundletool/releases/download/1.18.3/bundletool-all-1.18.3.jar'
BUNDLETOOL_SIZE = 32520401
BUNDLETOOL_SHA = 'a099cfa1543f55593bc2ed16a70a7c67fe54b1747bb7301f37fdfd6d91028e29'
LIMIT = 8 * 1024 * 1024
EXPECTED_CHANGES = {
    WORKFLOW, 'mobile/scripts/audit-original-android.py',
    'mobile/scripts/test-audit-original-android.py', 'mobile/scripts/plan-store-artwork.py',
}


def invocation(env, event, head, parent):
    REQUIRE(env['GITHUB_REPOSITORY'] == RECOVERY['REPO']
            and env['GITHUB_REPOSITORY_ID'] == str(RECOVERY['REPO_ID'])
            and env['GITHUB_EVENT_NAME'] == 'push' and env['GITHUB_REF'] == REF
            and env['GITHUB_RUN_ATTEMPT'] == '1' and event['before'] == PARENT
            and event['after'] == head and env['GITHUB_SHA'] == head and parent == PARENT,
            'Unexpected follow-up audit invocation')


def guard():
    event = json.loads(Path(os.environ['GITHUB_EVENT_PATH']).read_text())
    head = subprocess.check_output(['git', 'rev-parse', 'HEAD'], text=True).strip()
    parent = subprocess.check_output(['git', 'rev-parse', 'HEAD^'], text=True).strip()
    invocation(os.environ, event, head, parent)
    changed = subprocess.check_output(['git', 'diff', '--name-only', '-z', parent, head]).split(b'\0')
    REQUIRE(set(p.decode() for p in changed if p) == EXPECTED_CHANGES,
            'Unexpected audit change set')


def inputs():
    gh = RECOVERY['github_json']
    REQUIRE(gh('git/ref/heads/' + RECOVERY['ORIGINAL_REF'])['object']['sha'] == RECOVERY['REVISION']
            and gh('git/ref/heads/' + RECOVERY['RECOVERY_REF'])['object']['sha'] == ORIGINAL['RECOVERY_HEAD']
            and gh('git/ref/heads/release/paired-mobile')['object']['sha'] == os.environ['GITHUB_SHA'],
            'Original signed, recovery or reviewed ref changed')
    current = gh('actions/runs/' + os.environ['GITHUB_RUN_ID'])
    REQUIRE(current['path'] == WORKFLOW and current['repository']['id'] == RECOVERY['REPO_ID']
            and current['head_sha'] == os.environ['GITHUB_SHA']
            and current['head_branch'] == 'release/paired-mobile'
            and current['run_attempt'] == 1 and current['event'] == 'push', 'Unexpected audit run')
    previous = gh('actions/runs/52876142960')
    REQUIRE(previous['id'] == 52876142960 and previous['head_sha'] == PARENT
            and previous['path'] == '.github/workflows/original-pair-audit.yml'
            and previous['repository']['id'] == RECOVERY['REPO_ID']
            and previous['status'] == 'completed' and previous['conclusion'] == 'failure'
            and previous['run_attempt'] == 1, 'Prior audit evidence changed')
    base = 'actions/runs/'
    original = base + str(RECOVERY['ORIGINAL_RUN'])
    RECOVERY['verify_original'](
        gh(original), gh(original + '/jobs?per_page=100'),
        gh(original + '/artifacts?per_page=100'), gh(base + '52161203858'),
        gh(base + '52209878518'), gh(base + '52209878518/jobs?per_page=100'))
    with TemporaryDirectory(dir=os.environ['RUNNER_TEMP']) as temp:
        archive = Path(temp) / 'paired-build-inputs.zip'
        with archive.open('xb') as output:
            subprocess.run(['gh', 'api', f"repos/{RECOVERY['REPO']}/actions/artifacts/{RECOVERY['INPUT_ID']}/zip"],
                           stdout=output, stderr=subprocess.DEVNULL, check=True, timeout=90)
        RECOVERY['restore_inputs'](archive)
    print('Original QA and exact digest-pinned versioned inputs verified.', flush=True)


def require_unique(parts, allowed):
    keys = [k for k, _ in parts]
    if len(keys) != len(set(keys)) or not set(keys) <= allowed:
        raise ValueError('Duplicate or unknown singleton field')
    return dict(parts)


def node(data):
    # AAPT2 XmlNode carries exactly one element/text and optional SourcePosition.
    fields = require_unique(list(FIELDS(data)), {1, 2, 3})
    if (1 in fields) == (2 in fields):
        raise ValueError('Ambiguous XML node')
    if 3 in fields:
        position = require_unique(list(FIELDS(fields[3])), {1, 2})
        if any(type(v) is not int for v in position.values()):
            raise ValueError('Invalid source position')
    value = fields[1] if 1 in fields else fields[2]
    if not isinstance(value, bytes):
        raise ValueError('Invalid XML node wire type')
    if 2 in fields:
        value.decode('utf-8')
        return None
    return value


def element(data):
    parts = list(FIELDS(data))
    fixed = require_unique([(k, v) for k, v in parts if k not in (1, 4, 5)], {2, 3})
    if not isinstance(fixed[3], bytes) or not fixed[3] or not isinstance(fixed.get(2, b''), bytes):
        raise ValueError('Malformed XML element')
    fixed[3].decode('utf-8')
    fixed.get(2, b'').decode('utf-8')
    attrs = {}
    for k, raw in parts:
        if k == 4:
            attr = require_unique(list(FIELDS(raw)), {1, 2, 3, 4, 5, 6})
            ns, name = attr.get(1, b''), attr[2]
            if not isinstance(ns, bytes) or not isinstance(name, bytes) or not name:
                raise ValueError('Malformed XML attribute')
            ns.decode('utf-8')
            name.decode('utf-8')
            key = (ns, name)
            if key in attrs:
                raise ValueError('Duplicate manifest attribute')
            attrs[key] = attr
    return fixed.get(2, b''), fixed[3], attrs, [v for k, v in parts if k == 5]


def literal(attr, numeric):
    values = []
    if attr.get(3):
        raw = attr[3]
        if not isinstance(raw, bytes):
            raise ValueError('Invalid raw manifest value')
        if numeric:
            if not re.fullmatch(rb'[0-9]+', raw):
                raise ValueError('Nonnumeric target SDK')
            values.append(int(raw))
        else:
            values.append(raw.decode('utf-8'))
    if 6 in attr:
        item = require_unique(list(FIELDS(attr[6])), set(range(1, 11)))
        concrete, = [(k, v) for k, v in item.items() if k <= 7]
        kind, value = concrete
        if numeric:
            if kind != 7:
                raise ValueError('Unexpected SDK item')
            primitive = require_unique(list(FIELDS(value)), {6, 7})
            tag, = primitive
            number = primitive[tag]
            if type(number) is not int:
                raise ValueError('Invalid SDK integer')
            values.append(number)
        else:
            if kind not in (2, 3):
                raise ValueError('Nonliteral permission name')
            string = require_unique(list(FIELDS(value)), {1})
            values.append(string[1].decode('utf-8'))
    value, = set(values)
    if numeric:
        if not 1 <= value <= 1000:
            raise ValueError('Invalid target SDK')
    elif not value:
        raise ValueError('Empty permission name')
    return value


def wire_details(data):
    root = node(data)
    if root is None:
        raise ValueError('Manifest has no root element')
    ns, name, _, children = element(root)
    if ns or name != b'manifest':
        raise ValueError('Unexpected manifest root')
    sdks, permissions = [], []
    for child in children:
        raw = node(child)
        if raw is None:
            continue
        ns, name, attrs, _ = element(raw)
        if name == b'uses-sdk':
            if ns:
                raise ValueError('Namespaced uses-sdk is ambiguous')
            key = ANDROID, b'targetSdkVersion'
            sdks.append(literal(attrs[key], True) if key in attrs else None)
        elif name == b'uses-permission' or name.startswith(b'uses-permission-sdk-'):
            if ns:
                raise ValueError('Namespaced permission is ambiguous')
            permissions.append(literal(attrs[ANDROID, b'name'], False))
    if len(sdks) > 1:
        raise ValueError('Duplicate uses-sdk')
    return (sdks[0] if sdks else None), sorted(permissions)


def xml_details(data, base=False):
    if not 0 < len(data) <= LIMIT or re.search(rb'<!\s*(?:DOCTYPE|ENTITY)', data, re.I):
        raise ValueError('Unexpected decoded XML')
    root = ElementTree.fromstring(data)
    if root.tag != 'manifest' or (base and root.get('package') != RECOVERY['PACKAGE']):
        raise ValueError('Unexpected decoded manifest identity')
    sdks, permissions = [], []
    for child in root:
        if child.tag == 'uses-sdk':
            target = child.get(NS + 'targetSdkVersion')
            if target is not None and not re.fullmatch(r'[0-9]+', target):
                raise ValueError('Unexpected decoded target SDK')
            sdks.append(int(target) if target is not None else None)
        elif child.tag == 'uses-permission' or child.tag.startswith('uses-permission-sdk-'):
            name = child.get(NS + 'name')
            if not name:
                raise ValueError('Missing decoded permission name')
            permissions.append(name)
    if len(sdks) > 1:
        raise ValueError('Duplicate decoded uses-sdk')
    return (sdks[0] if sdks else None), sorted(permissions)


def manifest_report(path, dump):
    with ZipFile(path) as archive:
        names = archive.namelist()
        if len(names) != len(set(names)):
            raise ValueError('Duplicate ZIP member')
        manifests = [n for n in names if n.endswith('/manifest/AndroidManifest.xml')]
        if BUNDLE['BASE_MANIFEST'] not in manifests or not 0 < len(manifests) <= 100:
            raise ValueError('Missing or excessive manifest modules')
        details = {}
        for name in sorted(manifests):
            module, = re.fullmatch(r'([A-Za-z0-9_]+)/manifest/AndroidManifest\.xml', name).groups()
            if not 0 < archive.getinfo(name).file_size <= LIMIT:
                raise ValueError('Unexpected manifest size')
            try:
                first = wire_details(archive.read(name))
            except Exception:
                receipt('manifestWireReader')
                raise
            try:
                second = xml_details(dump(module), module == 'base')
            except Exception:
                receipt('manifestOfficialReader')
                raise
            if first != second:
                receipt('manifestReaderAgreement')
                raise ValueError('Independent manifest readers disagree')
            details[module] = first
    target = details['base'][0]
    if target is None or any(sdk not in (None, target) for sdk, _ in details.values()):
        raise ValueError('Missing or conflicting target SDK')
    return target, any('android.permission.READ_CONTACTS' in p for _, p in details.values()), len(details)


def digest(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def fetch_bundletool(root):
    jar = root / 'bundletool.jar'
    # Official GitHub release 1.18.3; exact release asset size and SHA256 pinned.
    # No Expo token, store credentials, app path or signed bytes reach curl.
    env = {k: v for k, v in os.environ.items() if k in ('PATH', 'LANG', 'LC_ALL')}
    env['HOME'] = str(root)
    subprocess.run(['curl', '-q', '--fail', '--silent', '--location', '--proto', '=https',
                    '--proto-redir', '=https', '--max-time', '120', '--max-filesize', str(BUNDLETOOL_SIZE),
                    '--output', str(jar), BUNDLETOOL_URL],
                   env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True, timeout=135)
    if jar.stat().st_size != BUNDLETOOL_SIZE or digest(jar) != BUNDLETOOL_SHA:
        raise ValueError('Bundletool release digest mismatch')
    return jar, env


def manifest_stage(path, root):
    try:
        jar, env = fetch_bundletool(root)
        receipt('bundletoolPin', {'version': '1.18.3', 'sha256': BUNDLETOOL_SHA})
    except Exception:
        receipt('bundletoolPin')
        raise
    java = ['java', '-Duser.language=en', '-Duser.country=US', '-jar', str(jar)]
    # Bundletool validation is read-only. Output stays in the runner.
    try:
        subprocess.run([*java, 'validate', '--bundle=' + str(path)], check=True, env=env,
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=180)
        receipt('bundletoolValidation', {})
    except Exception:
        receipt('bundletoolValidation')
        raise
    def dump(module):
        return subprocess.check_output([*java, 'dump', 'manifest', '--bundle=' + str(path),
                                        '--module=' + module], stderr=subprocess.DEVNULL,
                                       env=env, timeout=90)
    target, contacts, count = manifest_report(path, dump)
    return {'targetSdkVersion': target, 'readContactsDeclared': contacts, 'moduleCount': count,
            'bundletoolVersion': '1.18.3', 'bundletoolSha256': BUNDLETOOL_SHA}


def signer_stage(path):
    output = subprocess.check_output(['keytool', '-J-Duser.language=en', '-J-Duser.country=US',
                                      '-printcert', '-jarfile', str(path), '-rfc'],
                                     stderr=subprocess.DEVNULL, text=True, timeout=180)
    return {'signerCertificateSha256': ORIGINAL['fingerprint'](output)}


def receipt(stage, data=None):
    print(json.dumps({'androidAabEvidence': stage, 'status': 'verified' if data is not None else 'failed',
                      'package': RECOVERY['PACKAGE'], 'versionCode': 14,
                      'buildId': RECOVERY['IDS']['android'], 'source': RECOVERY['REVISION'],
                      **(data or {})}, sort_keys=True), flush=True)


def independent_evidence(stages):
    failed = False
    for stage, action in stages:
        try:
            receipt(stage, action())
        except Exception:
            receipt(stage)
            failed = True
    if failed:
        raise ValueError('One or more independent evidence stages failed')


def bundle():
    build = ORIGINAL['get_build']('android', ORIGINAL['config']())
    receipt('authenticatedMetadata', {})
    with TemporaryDirectory(dir=os.environ['RUNNER_TEMP']) as temp:
        root = Path(temp)
        result = root / 'finished-build.json'
        result.write_text(json.dumps(build))
        (root / 'build-result.json').write_text(json.dumps({'id': RECOVERY['IDS']['android']}))
        path = root / 'borrowhood.aab'
        BUNDLE['main'](result, path, RECOVERY['REVISION'])
        receipt('strictSignatureAndIdentity', {})
        independent_evidence([
            ('archiveSha256', lambda: {'sha256': digest(path)}),
            ('leafSigner', lambda: signer_stage(path)),
            ('moduleManifests', lambda: manifest_stage(path, root)),
        ])
    # Neither signed archive nor raw URLs leave runner temporary storage.


if __name__ == '__main__':
    mode = sys.argv[1]
    try:
        guard()
        {'inputs': inputs, 'bundle': bundle, 'history': ORIGINAL['history']}[mode]()
    except Exception:
        raise SystemExit(f'Android evidence follow-up stopped during {mode}; see sanitized stage receipts.') from None
