"""Choose a fresh Google Play version code in a disposable EAS checkout."""
import json
from pathlib import Path
import re
import sys

MAX_CODE = 2_100_000_000


def version_code(value):
    if not re.fullmatch(r'[1-9][0-9]{0,9}', str(value)) or int(value) > MAX_CODE:
        raise ValueError('Invalid Google Play version code')
    return int(value)


def prepare(root, requested, builds):
    app = root / 'app.json'
    data = json.loads(app.read_text())
    expo = data['expo']
    android = expo['android']
    if android['package'] != 'com.borrowhood.app' or expo['ios']['bundleIdentifier'] != android['package']:
        raise ValueError('Both targets must identify Borrowhood')
    config = json.loads((root / 'eas.json').read_text())
    profile = config['build']['android-store']
    if (config['cli']['appVersionSource'] != 'local' or profile['distribution'] != 'store'
            or profile['environment'] != 'production' or profile['android']['buildType'] != 'app-bundle'
            or profile['android']['autoIncrement'] is not False):
        raise ValueError('Expected a versioned Android store bundle')
    if not isinstance(builds, list) or any(not isinstance(b, dict) for b in builds):
        raise ValueError('Could not verify Android build history')
    codes = [version_code(b['appBuildVersion']) for b in builds if b.get('appBuildVersion') is not None]
    if not codes:
        raise ValueError('Could not verify any Android version codes')
    highest = max(version_code(android['versionCode']), *codes)
    candidate = version_code(highest + 1 if requested == 'auto' else requested)
    if candidate <= highest:
        raise ValueError('The Android version code must exceed the project and Expo history')
    android['versionCode'] = candidate
    app.write_text(json.dumps(data, indent=2) + '\n')
    print('Prepared Android version code', candidate)
    return candidate


if __name__ == '__main__':
    prepare(Path(__file__).resolve().parents[1], sys.argv[1], json.loads(Path(sys.argv[2]).read_text()))
