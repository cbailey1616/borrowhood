"""Validate the exact finished EAS artifact and report only the private dashboard link."""
import json
import os
from pathlib import Path
import re
import sys


def single_build(result):
    if isinstance(result, list):
        if len(result) != 1:
            raise ValueError('Expected exactly one build')
        result = result[0]
    build_id = result['id']
    if not re.fullmatch(r'[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}', build_id):
        raise ValueError('Invalid Expo identifier')
    return result


def verify(platform, result, expo, requested_id, revision=None):
    result = single_build(result)
    build_id = result['id']
    if platform not in ('ios', 'android') or build_id != requested_id:
        raise ValueError('Unexpected platform or Expo identifier')
    expected = str(expo[platform]['buildNumber' if platform == 'ios' else 'versionCode'])
    if (result.get('status') != 'FINISHED' or result.get('platform', '').lower() != platform
            or str(result.get('appBuildVersion')) != expected or result.get('appVersion') != expo['version']):
        raise ValueError('Unexpected build status, platform, version or build number')
    if result.get('project', {}).get('id') != expo['extra']['eas']['projectId']:
        raise ValueError('Wrong Expo project')
    expected_profile = 'testflight' if platform == 'ios' else 'android-store'
    if result.get('buildProfile') != expected_profile or result.get('distribution') != 'STORE':
        raise ValueError('Wrong signing profile or distribution')
    if revision and result.get('gitCommitHash') != revision:
        raise ValueError('Expo built a different commit or did not record one')
    archive = result.get('artifacts') or {}
    if not (archive.get('applicationArchiveUrl') or archive.get('buildUrl')):
        raise ValueError('No signed build artifact')
    return f"[{platform} build {expected}](https://expo.dev/accounts/{expo['owner']}/projects/{expo['slug']}/builds/{build_id})"


if __name__ == '__main__':
    if sys.argv[1] == '--id':
        print(single_build(json.loads(Path(sys.argv[2]).read_text()))['id'])
        sys.exit()
    platform, result, requested_id = sys.argv[1:]
    print(verify(platform, json.loads(Path(result).read_text()), json.loads(Path('app.json').read_text())['expo'], requested_id, os.getenv('GITHUB_SHA')))
    if platform == 'android':
        print('Signed AAB verified. See the U.S. open testing job for Google submission status.')
