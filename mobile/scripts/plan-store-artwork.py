"""Re-use captured artwork only when its complete visual-input provenance holds.

No store, signing or deployment access. Missing/expired/ambiguous proof requires
fresh captures. The original source commit is never relabelled as a new capture.
"""
import json
import os
from pathlib import Path
import re
import subprocess
import sys
from datetime import datetime, timezone

REPO = 'cbailey1616/borrowhood'
REPO_ID = 1146399069
ARTWORK_WORKFLOW = 468429666
ORIGINAL_WORKFLOW = 359178893
ORIGINAL_RUN = 52189932384
ORIGINAL_REVISION = 'c4ee25c553eba0a16730a3a49f969fce3cba53b7'
ORIGINAL_BRANCH = 'testflight-release/324-14'
REVIEW_BRANCH = 'release/paired-mobile'
ROOT = Path(__file__).resolve().parents[2]
SHA = re.compile(r'[0-9a-f]{40}')
DIGEST = re.compile(r'sha256:[0-9a-f]{64}')

# All tracked leaf paths are compared, not a shortlist of UI directories.
# Only these exact release orchestration files have been inspected as separate
# from the native app, JS bundle, fixture/capture tools and their dependencies.
RELEASE_ONLY = frozenset({
    '.github/workflows/deploy.yml',
    '.github/workflows/testflight.yml',
    'docs/qa/mobile-release.md',
    'mobile/scripts/download-eas-bundle.py',
    'mobile/scripts/publish-play-test.py',
    'mobile/scripts/read-eas-pair-history.cjs',
    'mobile/scripts/recover-test-pair.py',
    'mobile/scripts/test-android-release.py',
    'mobile/scripts/test-download-eas-bundle.py',
    'mobile/scripts/test-publish-play-test.py',
    'mobile/scripts/test-recover-test-pair.py',
    'mobile/scripts/verify-store-build.py',
})
ADDITION_ONLY = frozenset({
    'mobile/scripts/plan-store-artwork.py',
    'mobile/scripts/test-plan-store-artwork.py',
})
# These separately approved one-time audits read previously signed artifacts only. Pin
# each exact addition; later edits or mode changes are not implicitly exempt.
AUDIT_ADDITIONS = {
    '.github/workflows/original-pair-audit.yml': '3e4e653256d3e330424389459ce75355f613131a',
    'mobile/scripts/audit-original-pair.py': 'ad3d52c1c0fc1cd23d848a4d8b84d57b98c2f007',
    'mobile/scripts/test-audit-original-pair.py': '0294908358bc98e44da17b49c0762863ffa9aeb9',
    '.github/workflows/original-android-evidence.yml': '5e0921c21f4782c008fdb42161b4c35a7832f53d',
    'mobile/scripts/audit-original-android.py': 'afcdaf5358b8d415bc0b77b6a23d076e482cbc3f',
    'mobile/scripts/test-audit-original-android.py': 'd9f1458dd6141a8c369958a68159082cd3439c54',
}
# The sole approved transition adds a decision/aggregate gate while preserving
# the original capture and parity steps. Later orchestration changes require a
# fresh render; do not ignore the artwork workflow wholesale.
ARTWORK_PATH = '.github/workflows/store-artwork.yml'
WRAPPER_TRANSITION = (
    '57e4616dbb0c9462dd39855050c2d11555ef8921',
    '43188a853d22b56c9e1268295df6cf58d42adb55',
)
ORIGINAL_ARTIFACTS = {
    'borrowhood-ui-review': (18010786474, '6eb769db34c8b0b880c647a27ca1d6cc5e63b215ed0d117dfe7ffcc8135558e5'),
    'borrowhood-play-store-promotional': (18009521312, '63806e36a6edbbc4d849633dc434b459c73ece5b04b12a479cd3bbaffff17275'),
    'borrowhood-play-store-screenshots': (18009416502, '2a82cad84d8cfdc0ea5d6161480eef3b28bbacbb20c2986763fa9e6e65718873'),
    'borrowhood-app-store-promotional': (18009252325, '418de5a02ea395ab27ba41dd781daaf1658e1309975973db53f8178e30a8aece'),
    'borrowhood-app-store-screenshots': (18009252274, '6742e7ef49c11754d37c76c7724414a942cbf8af3d2acef8b0ddaf5662e9984f'),
}
REQUIRED_JOBS = {
    'apple / capture': (
        161388333803, ('Capture App Store screens on iPhone and iPad',
                       'Save native source captures', 'Build promotional screenshot set',
                       'Save promotional screenshot set', 'Capture native UI review screens',
                       'Save screenshots and build log')),
    'google / capture': (
        161388333919, ('Capture phone and tablet screens at native resolutions',
                       'Save native PNGs and provenance for review',
                       'Build matching Play promotional pages', 'Save promotional artwork for review')),
    'Verify both store galleries against this commit': (
        161407660629, ('Check scene order, sizes and source revisions',)),
}


class Ineligible(ValueError):
    pass


def require(condition, reason):
    if not condition:
        raise Ineligible(reason)


def git(*args):
    return subprocess.check_output(['git', *args], cwd=ROOT, stderr=subprocess.DEVNULL, timeout=40)


def tree(revision):
    require(SHA.fullmatch(revision), 'Invalid revision')
    # ls-tree is complete, NUL-separated, includes mode/type and gitlinks;
    # missing commit/object or malformed records cannot produce equivalence.
    raw = git('ls-tree', '-r', '--full-tree', '-z', revision)
    require(raw.endswith(b'\0'), 'Empty or incomplete tree')
    entries = {}
    for record in raw[:-1].split(b'\0'):
        metadata, path = record.split(b'\t', 1)
        mode, kind, digest = metadata.decode('ascii').split(' ')
        name = path.decode('utf-8')
        require(name and name not in entries and SHA.fullmatch(digest)
                and (mode, kind) in (('100644', 'blob'), ('100755', 'blob'),
                                    ('120000', 'blob'), ('160000', 'commit')), 'Invalid tree entry')
        entries[name] = (mode, kind, digest)
    require(entries, 'Empty tree')
    return entries


def changed_visual_paths(before, after):
    require(before and after, 'Missing complete tree')
    changed = []
    for path in sorted(set(before) | set(after)):
        old, new = before.get(path), after.get(path)
        if old == new:
            continue
        # No deletions or type/mode changes can be classified as release-only.
        if (new and new[:2] == ('100644', 'blob')
                and (old is None or old[:2] == new[:2])):
            if path in RELEASE_ONLY or (path in ADDITION_ONLY and old is None):
                continue
            if old is None and AUDIT_ADDITIONS.get(path) == new[2]:
                continue
            if (path == ARTWORK_PATH and old
                    and (old[2], new[2]) == WRAPPER_TRANSITION):
                continue
        changed.append(path)
    return changed


def equivalent(source, candidate):
    require(SHA.fullmatch(source) and SHA.fullmatch(candidate), 'Invalid source revision')
    git('merge-base', '--is-ancestor', source, candidate)
    require(not changed_visual_paths(tree(source), tree(candidate)),
            'Visual inputs or unclassified files changed')


def github_json(path):
    return json.loads(subprocess.check_output(['gh', 'api', 'repos/' + REPO + '/' + path],
                                             stderr=subprocess.DEVNULL, timeout=10))


def verify_run(run, jobs_response, artifacts_response, run_id, now):
    original = run_id == ORIGINAL_RUN
    source = run['head_sha']
    branch = ORIGINAL_BRANCH if original else REVIEW_BRANCH
    path = '.github/workflows/testflight.yml' if original else ARTWORK_PATH
    require(SHA.fullmatch(source) and run['id'] == run_id
            and run['workflow_id'] == (ORIGINAL_WORKFLOW if original else ARTWORK_WORKFLOW)
            and run['path'] == path and run['repository']['id'] == REPO_ID
            and run['head_repository']['id'] == REPO_ID and run['head_branch'] == branch
            and run['event'] == 'push' and run['run_attempt'] == 1
            and run['status'] == 'completed'
            and run['conclusion'] == ('failure' if original else 'success')
            and (not original or source == ORIGINAL_REVISION), 'Wrong capture run identity')
    jobs = jobs_response['jobs']
    require(jobs_response['total_count'] == len(jobs)
            and len({j['id'] for j in jobs}) == len(jobs), 'Incomplete or duplicate job evidence')
    for name, (original_id, required_steps) in REQUIRED_JOBS.items():
        expected = 'artwork / ' + name if original else name
        matching = [j for j in jobs if j['name'] == expected]
        require(len(matching) == 1, 'Missing or duplicate capture/parity job')
        j = matching[0]
        require(j['status'] == 'completed' and j['conclusion'] == 'success'
                and j['run_id'] == run_id and j['run_attempt'] == 1 and j['head_sha'] == source
                and j['head_branch'] == branch and type(j['runner_id']) is int and j['runner_id'] > 0
                and (not original or j['id'] == original_id), 'Capture/parity did not actually pass')
        for step in required_steps:
            require([s['conclusion'] for s in j['steps'] if s['name'] == step] == ['success'],
                    'Missing successful capture/parity step')
    artifacts = artifacts_response['artifacts']
    require(artifacts_response['total_count'] == len(artifacts)
            and len({a['id'] for a in artifacts}) == len(artifacts), 'Incomplete artifact evidence')
    evidence = {}
    for name, (original_id, original_digest) in ORIGINAL_ARTIFACTS.items():
        matches = [a for a in artifacts if a['name'] == name]
        require(len(matches) == 1, 'Missing or ambiguous capture artifact')
        a = matches[0]
        expires = datetime.fromisoformat(a['expires_at'].replace('Z', '+00:00'))
        require(type(a['id']) is int and a['id'] > 0
                and a['expired'] is False and expires > now and type(a['size_in_bytes']) is int and a['size_in_bytes'] > 0
                and DIGEST.fullmatch(a['digest'])
                and a['workflow_run'] == {'id': run_id, 'repository_id': REPO_ID,
                                          'head_repository_id': REPO_ID, 'head_branch': branch,
                                          'head_sha': source}
                and (not original or (a['id'], a['digest']) == (original_id, 'sha256:' + original_digest)),
                'Expired, changed or unrelated capture artifact')
        evidence[name] = (a['id'], a['digest'])
    return source, evidence


def candidates():
    # The original paired build failed after signing, not in artwork. It is the
    # only failed run allowed. All three successful jobs and five artifacts are
    # independently pinned and rechecked. Later baselines must be actual fresh
    # captures from a successful, direct review-branch push (never a PR preview
    # or chained reuse). Bound the search; no match means fresh.
    yield ORIGINAL_RUN
    response = github_json(f'actions/workflows/{ARTWORK_WORKFLOW}/runs?branch=release%2Fpaired-mobile&event=push&status=success&per_page=10')
    runs = response['workflow_runs']
    require(isinstance(runs, list) and len(runs) <= 10, 'Invalid capture run list')
    for run in runs:
        require(type(run['id']) is int and run['id'] > 0, 'Invalid run ID')
        yield run['id']


def choose(candidate, current_run, now):
    for run_id in candidates():
        if run_id == current_run:
            continue
        try:
            base = 'actions/runs/' + str(run_id)
            run = github_json(base)
            equivalent(run['head_sha'], candidate)
            source, artifacts = verify_run(run, github_json(base + '/jobs?per_page=100'),
                                           github_json(base + '/artifacts?per_page=100'), run_id, now)
            return run_id, source, artifacts
        except (Ineligible, OSError, ValueError, KeyError, TypeError, AttributeError, subprocess.SubprocessError):
            # Ineligible evidence is never interpreted as a pass.
            continue
    return None


def valid_gate(env):
    if env.get('PLAN') != 'success':
        return False
    outcomes = tuple(env.get(key) for key in ('APPLE', 'GOOGLE', 'COMPARE'))
    if env.get('MODE') == 'fresh':
        return outcomes == ('success',) * 3 and not env.get('SOURCE_RUN') and not env.get('SOURCE_REVISION')
    if env.get('MODE') == 'reuse':
        return (outcomes == ('skipped',) * 3
                and bool(re.fullmatch(r'[1-9][0-9]*', env.get('SOURCE_RUN', '')))
                and bool(SHA.fullmatch(env.get('SOURCE_REVISION', ''))))
    return False


def plan():
    candidate = os.environ['GITHUB_SHA']
    require(SHA.fullmatch(candidate) and git('rev-parse', 'HEAD').decode().strip() == candidate,
            'Checkout is not the exact workflow revision')
    proof = None
    if (os.environ.get('FORCE_CAPTURE') != 'true' and os.environ.get('GITHUB_REPOSITORY') == REPO
            and os.environ.get('GITHUB_REPOSITORY_ID') == str(REPO_ID)):
        try:
            proof = choose(candidate, int(os.environ['GITHUB_RUN_ID']), datetime.now(timezone.utc))
        except (Ineligible, OSError, ValueError, KeyError, TypeError, AttributeError, subprocess.SubprocessError):
            pass
    with Path(os.environ['GITHUB_OUTPUT']).open('a') as out, Path(os.environ['GITHUB_STEP_SUMMARY']).open('a') as summary:
        if proof:
            run_id, source, artifacts = proof
            print(f'mode=reuse\nrun_id={run_id}\nsource={source}', file=out)
            print(f'## Verified prior artwork\n\n'
                  f'Candidate: `{candidate}`\n\n'
                  f'Actual capture revision: `{source}` · [Run {run_id}](https://github.com/{REPO}/actions/runs/{run_id})\n\n'
                  'Complete visual-input tree validated; both native galleries, promotional parity and UI review '
                  'passed at the actual capture revision. No screenshots have been regenerated.\n', file=summary)
            for name, (artifact_id, digest) in sorted(artifacts.items()):
                print(f'- {name}: artifact {artifact_id}, `{digest}`', file=summary)
        else:
            print('mode=fresh\nrun_id=\nsource=', file=out)
            print('No eligible matching artwork evidence (or a refresh was requested). Both captures and parity are required.', file=summary)


if __name__ == '__main__':
    if sys.argv[1:] == ['--gate']:
        if not valid_gate(os.environ):
            raise SystemExit('Artwork gate failed: no complete validated evidence or fresh parity')
        print('Artwork gate satisfied by ' + os.environ['MODE'])
    elif not sys.argv[1:]:
        plan()
    else:
        raise SystemExit('Invalid artwork gate arguments')
