"""One-time, submission-only recovery of the original 324/14 artifacts.

No build, signing, arbitrary build ID, or store mutation is performed here.
The existing paired release workflow owns submission and Google-before-iOS order.
"""
import hashlib
import json
import os
from pathlib import Path
import runpy
import shutil
import subprocess
import sys
from datetime import datetime
from zipfile import ZipFile

HERE = Path(__file__).resolve().parent
MOBILE = HERE.parent
REPO = 'cbailey1616/borrowhood'
REPO_ID = 1146399069
WORKFLOW = 359178893
ORIGINAL_RUN = 52189932384
ORIGINAL_REF = 'testflight-release/324-14'
RECOVERY_REF = 'testflight-release/recovery-324-14'
REVISION = 'c4ee25c553eba0a16730a3a49f969fce3cba53b7'
PROJECT = '7ac93977-f96c-4e47-a9c5-c1802b9ae3d5'
PACKAGE = 'com.borrowhood.app'
IDS = {
    'android': 'c14fe4d5-8d66-41fb-9bb6-0bcfae6ab788',
    'ios': '2b2ac2b6-c776-43c1-a13b-4d96c1d121dd',
}
VERSIONS = {'android': '14', 'ios': '324'}
INPUT_ID = 18008032139
INPUT_DIGEST = '88d7fd31b7894ae5473d2448c2d0e787b629e38c60ad63512aa818e6adf466f8'
# One explicitly approved follow-up is permitted only after the exact failed,
# pre-upload recovery below. Any extra run, retry, or store-access step fails closed.
PREVIOUS_RECOVERY_RUN = 52540585058
PREVIOUS_RECOVERY_SHA = 'f5ab3aa763c9cc332b49c3104b6f5ddce3ba18b9'
PREVIOUS_RECOVERY_JOB = 162557044852
PREVIOUS_SKIPPED_JOBS = {
    162557047187: "checks",
    162557047393: "prepare",
    162557047620: "Verify Play access without uploading or creating a release",
    162557048660: "artwork",
    162557048840: "Confirm open-test release state and U.S. targeting before signing",
    162557049988: "Signed ${{ matrix.platform }} test build",
    162557051228: "Submit the signed bundle to U.S. open testing",
    162557053298: "Submit the audited iOS build after Google accepts the test submission",
}
PREVIOUS_RECOVERY_STEPS = (
    (1, "Set up job", 'success'),
    (2, "Run actions/checkout@v6", 'success'),
    (3, "Require original exact QA and no previous submission; restore digest-pinned versioned inputs", 'success'),
    (4, "Run actions/setup-node@v6", 'success'),
    (5, "Run actions/setup-java@v5", 'success'),
    (6, "Install Expo config plugins without running install scripts", 'success'),
    (7, "Run expo/expo-github-action@v8", 'success'),
    (8, "Verify both original artifacts, previous iOS archive audit, Expo histories and signed AAB", 'failure'),
    (9, "Get short-lived Google Play access", 'skipped'),
    (10, "Require unchanged first-open-test state and verified AAB bytes", 'skipped'),
    (11, "Submit only original verified Android 14 to U.S. open testing", 'skipped'),
    (12, "Require unambiguous Google acceptance and reverify original iOS 324 with no duplicate", 'skipped'),
    (13, "Submit original audited iOS 324 to TestFlight without changing tester groups", 'skipped'),
    (24, "Post Run actions/setup-java@v5", 'success'),
    (25, "Post Run actions/setup-node@v6", 'skipped'),
    (26, "Post Run actions/checkout@v6", 'success'),
    (27, "Complete job", 'success'),
)
INPUT_FILES = frozenset(('app.json', 'eas.json', 'ios/Borrowhood/Info.plist',
                         'ios/Borrowhood.xcodeproj/project.pbxproj'))
GATES = {
    161387008521: 'checks / Mobile tests and bundles (iOS, Android)',
    161387008788: 'checks / Server, auth and privacy',
    161388333312: 'prepare',
    161388333803: 'artwork / apple / capture',
    161388333919: 'artwork / google / capture',
    161388733594: 'Confirm open-test release state and U.S. targeting before signing',
    161407660629: 'artwork / Verify both store galleries against this commit',
}


class RecoveryError(ValueError):
    pass


def require(condition, message):
    if not condition:
        raise RecoveryError(message)


def github_json(path):
    return json.loads(subprocess.check_output(['gh', 'api', 'repos/' + REPO + '/' + path],
                                              stderr=subprocess.DEVNULL, timeout=60))


def verify_original(run, job_response, artifact_response, native, audit, audit_jobs):
    require(run['id'] == ORIGINAL_RUN and run['run_attempt'] == 1
            and run['workflow_id'] == WORKFLOW and run['repository']['id'] == REPO_ID
            and run['head_sha'] == REVISION and run['head_branch'] == ORIGINAL_REF
            and run['path'] == '.github/workflows/testflight.yml'
            and run['event'] == 'push' and run['status'] == 'completed'
            and run['conclusion'] == 'failure', 'Original run identity changed')
    jobs = job_response['jobs']
    require(job_response['total_count'] == len(jobs) == len({j['id'] for j in jobs}) == 12
            and all(j['head_sha'] == REVISION and j['status'] == 'completed'
                    and j['run_id'] == ORIGINAL_RUN for j in jobs), 'Original jobs changed')
    jobs = {j['id']: j for j in jobs}

    def job(job_id, name, conclusion):
        j = jobs[job_id]
        require(j['name'] == name and j['conclusion'] == conclusion, 'Original job gate failed: ' + name)
        return j

    for job_id, name in GATES.items():
        job(job_id, name, 'success')
    job(161387009972, 'Verify Play access without uploading or creating a release', 'skipped')
    for platform, job_id in [('ios', 161388815635), ('android', 161388815643)]:
        j = job(job_id, f'Signed {platform} test build', 'failure')
        require(sum(s['name'] == 'Build signed test app' and s['conclusion'] == 'success' for s in j['steps']) == 1
                and [s['name'] for s in j['steps'] if s['conclusion'] == 'failure']
                == ['Check the exact completed build before reporting it'], 'Unexpected signed-job failure')
    for job_id, name in [(161407716314, 'Submit the signed bundle to U.S. open testing'),
                         (161407716450, 'Submit the audited iOS build after Google accepts the test submission')]:
        require(job(job_id, name, 'skipped')['steps'] == [], 'Prior submission may have started')
    artifacts = [a for a in artifact_response['artifacts'] if a['name'] == 'paired-build-inputs']
    require(len(artifacts) == 1, 'Original inputs are ambiguous')
    a = artifacts[0]
    require(a['id'] == INPUT_ID and not a['expired'] and a['digest'] == 'sha256:' + INPUT_DIGEST
            and a['workflow_run']['id'] == ORIGINAL_RUN
            and a['workflow_run']['head_sha'] == REVISION
            and a['workflow_run']['head_repository_id'] == REPO_ID, 'Original inputs changed')
    for r, run_id, path in [(native, 52161203858, '.github/workflows/native-refresh.yml'),
                            (audit, 52209878518, '.github/workflows/ios-archive-audit.yml')]:
        require(r['id'] == run_id and r['head_sha'] == REVISION and r['repository']['id'] == REPO_ID
                and r['path'] == path and r['status'] == 'completed' and r['conclusion'] == 'success',
                'Native refresh or signed iOS audit is not proven')
    j, = audit_jobs['jobs']
    require(audit_jobs['total_count'] == 1 and j['id'] == 161451083492
            and j['head_sha'] == REVISION and j['conclusion'] == 'success'
            and all(any(s['name'] == name and s['conclusion'] == 'success' for s in j['steps'])
                    for name in ('Fetch fresh metadata for the requested archive', 'Inspect the signed app')),
            'Original iOS archive audit did not pass')


def verify_previous_recovery(run, response):
    require(run['id'] == PREVIOUS_RECOVERY_RUN and run['run_attempt'] == 1
            and run['workflow_id'] == WORKFLOW and run['repository']['id'] == REPO_ID
            and run['head_sha'] == PREVIOUS_RECOVERY_SHA and run['head_branch'] == RECOVERY_REF
            and run['path'] == '.github/workflows/testflight.yml' and run['event'] == 'push'
            and run['status'] == 'completed' and run['conclusion'] == 'failure',
            'Previous recovery identity or terminal result changed')
    jobs = response['jobs']
    expected_ids = set(PREVIOUS_SKIPPED_JOBS) | {PREVIOUS_RECOVERY_JOB}
    require(response['total_count'] == len(jobs) == len(expected_ids)
            and {j['id'] for j in jobs} == expected_ids
            and all(j['head_sha'] == PREVIOUS_RECOVERY_SHA and j['status'] == 'completed'
                    and j['run_id'] == PREVIOUS_RECOVERY_RUN and j['run_attempt'] == 1
                    for j in jobs), 'Previous recovery job evidence is incomplete or changed')
    for j in jobs:
        if j['id'] == PREVIOUS_RECOVERY_JOB:
            require(j['name'] == 'Recover original signed Android 14 and iOS 324 without building'
                    and j['conclusion'] == 'failure'
                    and all(step['status'] == 'completed' for step in j['steps'])
                    and tuple((step['number'], step['name'], step['conclusion'])
                              for step in j['steps']) == PREVIOUS_RECOVERY_STEPS,
                    'Previous recovery may have reached store access or submission')
        else:
            require(j['name'] == PREVIOUS_SKIPPED_JOBS[j['id']]
                    and j['conclusion'] == 'skipped' and j['steps'] == [],
                    'Another previous build or submission job may have started')


def validate_invocation(env, current, original_ref, recovery_ref, runs, old_runs, previous, previous_jobs):
    require(env['GITHUB_REPOSITORY'] == REPO and env['GITHUB_EVENT_NAME'] == 'push'
            and env['GITHUB_REF'] == 'refs/heads/' + RECOVERY_REF and env['GITHUB_RUN_ATTEMPT'] == '1',
            'Recovery is restricted to the first exact branch push')
    require(original_ref['object']['sha'] == REVISION
            and recovery_ref['object']['sha'] == env['GITHUB_SHA'], 'Release or recovery branch moved')
    require(current['id'] == int(env['GITHUB_RUN_ID']) and current['workflow_id'] == WORKFLOW
            and current['repository']['id'] == REPO_ID and current['head_sha'] == env['GITHUB_SHA']
            and current['head_branch'] == RECOVERY_REF and current['run_attempt'] == 1
            and current['path'] == '.github/workflows/testflight.yml' and current['event'] == 'push'
            and current['status'] == 'in_progress' and current['conclusion'] is None
            and current['id'] != PREVIOUS_RECOVERY_RUN
            and current['head_sha'] != PREVIOUS_RECOVERY_SHA,
            'Unexpected recovery run')
    require(runs['total_count'] == len(runs['workflow_runs']) == 2
            and {run['id'] for run in runs['workflow_runs']} == {PREVIOUS_RECOVERY_RUN, current['id']},
            'Unapproved additional recovery run or incomplete history')
    prior, = [run for run in runs['workflow_runs'] if run['id'] == PREVIOUS_RECOVERY_RUN]
    for key in ('id', 'run_attempt', 'workflow_id', 'head_sha', 'head_branch', 'event', 'path',
                'status', 'conclusion'):
        require(prior[key] == previous[key], 'Previous recovery history changed')
    verify_previous_recovery(previous, previous_jobs)
    require(old_runs['total_count'] == len(old_runs['workflow_runs']) == 2
            and {r['id'] for r in old_runs['workflow_runs']} == {52116046129, ORIGINAL_RUN},
            'Unexpected signed release run history')


def verify_tooling_qa(response, revision):
    require(response['total_count'] == len(response['workflow_runs']),
            'Recovery tooling checks are incomplete or need pagination')
    required = {'.github/workflows/deploy.yml', '.github/workflows/native-refresh.yml',
                '.github/workflows/store-artwork.yml'}
    runs = [run for run in response['workflow_runs'] if run['path'] in required]
    require({run['path'] for run in runs} == required
            and all(run['head_sha'] == revision and run['repository']['id'] == REPO_ID
                    and run['head_branch'] == 'release/paired-mobile' and run['event'] == 'push'
                    and run['status'] == 'completed' and run['conclusion'] == 'success' for run in runs),
            'Exact recovery tooling push QA is not green')



def versioned_inputs(app, eas):
    expo = app['expo']
    require(expo['owner'] == 'cbailey1616' and expo['slug'] == 'borrowhood'
            and expo['version'] == '1.0.0' and expo['extra']['eas']['projectId'] == PROJECT
            and expo['android']['package'] == PACKAGE and expo['android']['versionCode'] == 14
            and expo['ios']['bundleIdentifier'] == PACKAGE and expo['ios']['buildNumber'] == '324',
            'Versioned project inputs do not match the signed artifacts')
    require(eas['submit']['testflight']['ios'] == {
        'appleId': 'cbailey1616@gmail.com', 'ascAppId': '6758581435', 'appleTeamId': '8H5NL2H27M'},
        'Wrong TestFlight submission profile')
    return expo


def restore_inputs(archive):
    require(hashlib.sha256(archive.read_bytes()).hexdigest() == INPUT_DIGEST,
            'Original versioned inputs digest mismatch')
    with ZipFile(archive) as z:
        require(len(z.namelist()) == len(INPUT_FILES) and set(z.namelist()) == INPUT_FILES
                and all(not i.is_dir() and 0 < i.file_size <= 1024 * 1024 for i in z.infolist()),
                'Unexpected versioned input archive paths or size')
        versioned_inputs(json.loads(z.read('app.json')), json.loads(z.read('eas.json')))
        # Only four digest-pinned files; never extract arbitrary paths.
        for name in INPUT_FILES:
            (MOBILE / name).write_bytes(z.read(name))


def proof(temp):
    base = 'actions/runs/'
    run_id = int(os.environ['GITHUB_RUN_ID'])
    validate_invocation(os.environ, github_json(base + str(run_id)),
                        github_json('git/ref/heads/' + ORIGINAL_REF),
                        github_json('git/ref/heads/' + RECOVERY_REF),
                        github_json(f'actions/workflows/{WORKFLOW}/runs?branch={RECOVERY_REF}&per_page=100'),
                        github_json(f'actions/workflows/{WORKFLOW}/runs?branch={ORIGINAL_REF}&per_page=100'),
                        github_json(base + str(PREVIOUS_RECOVERY_RUN)),
                        github_json(base + str(PREVIOUS_RECOVERY_RUN) + '/jobs?per_page=100'))
    revision = os.environ['GITHUB_SHA']
    require(github_json('git/ref/heads/release/paired-mobile')['object']['sha'] == revision,
            'Reviewed recovery tooling branch no longer matches this run')
    verify_tooling_qa(github_json('actions/runs?head_sha=' + revision
                                 + '&event=push&branch=release/paired-mobile&per_page=100'), revision)
    verify_original(github_json(base + str(ORIGINAL_RUN)),
                    github_json(base + str(ORIGINAL_RUN) + '/jobs?per_page=100'),
                    github_json(base + str(ORIGINAL_RUN) + '/artifacts?per_page=100'),
                    github_json(base + '52161203858'), github_json(base + '52209878518'),
                    github_json(base + '52209878518/jobs?per_page=100'))
    archive = temp / 'original-paired-build-inputs.zip'
    with archive.open('xb') as out:
        subprocess.run(['gh', 'api', f'repos/{REPO}/actions/artifacts/{INPUT_ID}/zip'],
                       stdout=out, stderr=subprocess.DEVNULL, check=True, timeout=90)
    restore_inputs(archive)
    print('Original exact QA, signed iOS audit, skipped submissions and versioned input digest verified.')


def expo_read(mode, argument=''):
    """Use the pinned EAS CLI's own authenticated read-only client."""
    try:
        executable = shutil.which('eas')
        require(executable is not None, 'Pinned EAS CLI unavailable')
        raw = subprocess.check_output(
            ['node', str(HERE / 'read-eas-pair-history.cjs'), executable, mode, str(argument)],
            cwd=MOBILE, stderr=subprocess.DEVNULL, timeout=90)
        result = json.loads(raw)
        require(isinstance(result, dict), 'Invalid Expo history result')
        return result
    except RecoveryError:
        raise
    except Exception:
        raise RecoveryError('Pinned EAS history request failed: ' + mode) from None


def timestamp(value):
    return datetime.fromisoformat(value.replace('Z', '+00:00'))


def verify_history(submissions, identities, platforms):
    for item in submissions:
        platform = item['platform'].lower()
        require(platform in IDS, 'Unexpected submission platform')
        build = item['submittedBuild']
        if build is not None:
            require(build['id'] not in (IDS[p] for p in platforms), 'Exact build already has a submission')
            if platform in platforms:
                require(str(build['appBuildVersion']) != VERSIONS[platform],
                        'Target version already has an Expo submission')
                if build['appBuildVersion'] is None:
                    require(timestamp(item['createdAt']) < timestamp(identities[platform]['createdAt']),
                            'Unknown recent submitted version')
        elif platform in platforms:
            require(timestamp(item['createdAt']) < timestamp(identities[platform]['createdAt']),
                    'Unidentified recent Expo submission')


def no_submissions(identities, platforms):
    for platform in platforms:
        data = expo_read('build-submissions', IDS[platform])
        require(data['id'] == IDS[platform] and data['submissions'] == [], 'Build already has a submission')
    seen = set()
    for offset in range(0, 1000, 50):
        app = expo_read('submissions', offset)
        require(app['id'] == PROJECT, 'Wrong Expo submission history')
        items = app['submissions']
        require(isinstance(items, list) and len(items) <= 50, 'Invalid Expo submission history')
        for item in items:
            require(item['id'] not in seen, 'Expo history pagination inconsistent')
            seen.add(item['id'])
        verify_history(items, identities, platforms)
        if len(items) < 50:
            print('Authenticated Expo submission history has no conflicting submission.')
            return
    raise ValueError('Expo history exceeds safe pagination limit')


def verify_build(platform, build, config):
    verifier = runpy.run_path(str(HERE / 'verify-store-build.py'))
    build = verifier['single_build'](build)
    verifier['verify'](platform, build, config, IDS[platform], REVISION)
    require(not build.get('isForIosSimulator') and timestamp(build['createdAt']) <= timestamp(build['completedAt']),
            'Unexpected build provenance')
    return build


def metadata(platforms, temp):
    config = versioned_inputs(json.loads((MOBILE / 'app.json').read_text()),
                              json.loads((MOBILE / 'eas.json').read_text()))
    identities = {}
    for platform in platforms:
        raw = subprocess.check_output(['eas', 'build:view', IDS[platform], '--json'],
                                      cwd=MOBILE, stderr=subprocess.DEVNULL, timeout=90)
        identities[platform] = verify_build(platform, json.loads(raw), config)
        print(f'Authenticated exact signed {platform} metadata: {IDS[platform]}, source {REVISION}.')
    history = expo_read('builds')
    require(isinstance(history.get('builds'), list) and 0 < len(history['builds']) <= 50
            and len({b['id'] for b in history['builds']}) == len(history['builds']),
            'Invalid Expo build history')
    for platform in platforms:
        require(history['id'] == PROJECT, 'Wrong Expo build history')
        items = [b for b in history['builds'] if b['platform'].lower() == platform]
        require(items and items[0]['id'] == IDS[platform]
                and [b['id'] for b in items if str(b['appBuildVersion']) == VERSIONS[platform]]
                == [IDS[platform]], 'Unexpected latest or duplicate target build')
    no_submissions(identities, platforms)
    if 'android' in platforms:
        # The signed source is NOT this recovery tooling commit.
        result = temp / 'finished-build.json'
        result.write_text(json.dumps(identities['android']))
        result.with_name('build-result.json').write_text(json.dumps({'id': IDS['android']}))
        bundle = temp / 'borrowhood.aab'
        runpy.run_path(str(HERE / 'download-eas-bundle.py'))['main'](result, bundle, REVISION)
        with bundle.open('rb') as f:
            digest = hashlib.file_digest(f, 'sha256').hexdigest()
        (temp / 'borrowhood.sha256').write_text(digest + '\n')
        print(f'Validated AAB SHA256: {digest}')


def play_result(path, expected):
    result = json.loads(path.read_text())
    require(result == {'package': PACKAGE, 'track': 'beta', 'versionCode': 14, 'result': expected}
            and type(result['versionCode']) is int,
            'Google acceptance or preflight was not unambiguous')


ACCEPTED_STATES = ('IN_REVIEW', 'APPROVED_NOT_PUBLISHED', 'PUBLISHED')


def confirm_android(temp):
    """Only a new authenticated GET can issue this job's TestFlight receipt."""
    play_result(temp / 'play-recovery-submission.json', 'submitted_for_review')
    play = runpy.run_path(str(HERE / 'publish-play-test.py'))
    require(play['PACKAGE'] == PACKAGE and play['TRACK'] == 'beta', 'Wrong Play destination')
    try:
        result = play['request']('GET', '/tracks/beta/releases')
    except play['PlayError']:
        raise RecoveryError('Play readback unavailable after commit. Reconcile Android 14 before iOS') from None
    releases = result.get('releases')
    require(not result.get('nextPageToken') and isinstance(releases, list) and len(releases) == 1,
            'Unconfirmed or ambiguous Google acceptance')
    release = releases[0]
    artifacts = release.get('activeArtifacts')
    lifecycle = release.get('releaseLifecycleState')
    require(release.get('track') == 'beta'
            and release.get('releaseName') == 'Borrowhood 14 – U.S. open testing'
            and isinstance(artifacts, list) and len(artifacts) == 1
            and type(artifacts[0].get('versionCode')) is int and artifacts[0]['versionCode'] == 14
            and lifecycle in ('RELEASE_LIFECYCLE_STATE_' + state for state in ACCEPTED_STATES),
            'Google did not confirm the expected beta release. Reconcile Android 14 before iOS')
    # Step outputs are scoped to this invocation. Never load a cached lifecycle
    # file or let a commit response alone enable the iOS step.
    state = lifecycle.removeprefix('RELEASE_LIFECYCLE_STATE_')
    with Path(os.environ['GITHUB_OUTPUT']).open('a') as output:
        print(f"accepted={os.environ['GITHUB_RUN_ID']}:14:{state}", file=output)
    print(f'Google confirmed Borrowhood beta 14: {state}.')


def main(mode):
    temp = Path(os.environ['RUNNER_TEMP'])
    if mode == 'proof':
        proof(temp)
    elif mode == 'artifacts':
        metadata(('android', 'ios'), temp)
    elif mode == 'confirm-play':
        confirm_android(temp)
    elif mode == 'ios':
        play_result(temp / 'play-recovery-submission.json', 'submitted_for_review')
        require(os.environ['GITHUB_RUN_ATTEMPT'] == '1'
                and os.environ.get('GOOGLE_ACCEPTED') in
                {f"{os.environ['GITHUB_RUN_ID']}:14:{state}" for state in ACCEPTED_STATES},
                'No fresh Google acceptance for this run')
        metadata(('ios',), temp)
    elif mode == 'preflight':
        diagnosis = json.loads((temp / 'play-recovery-inspection.json').read_text())
        require(diagnosis == {
            'package': PACKAGE, 'track': 'beta', 'result': 'edit_state_inspected',
            'lifecycleBefore': [], 'lifecycleAfter': [], 'targeting': 'us_only',
            'otherTracks': 'consistent', 'bundleVersions': [11],
            'editableReleases': [{'status': 'completed', 'versions': [11],
                                  'hasUserFraction': False, 'hasCountryTargeting': False}],
        }, 'Expected retained superseded beta state changed')
        play_result(temp / 'play-recovery-preflight.json', 'preflight_passed')
        with (temp / 'borrowhood.aab').open('rb') as f:
            require(hashlib.file_digest(f, 'sha256').hexdigest() ==
                    (temp / 'borrowhood.sha256').read_text().strip(), 'AAB bytes changed after validation')
    else:
        raise ValueError('Unknown recovery mode')


if __name__ == '__main__':
    try:
        main(sys.argv[1])
    except RecoveryError as error:
        raise SystemExit(f'Paired recovery stopped during {sys.argv[1]}: {error}. No retry without reconciliation.') from None
    except Exception:
        # No raw API payloads, signed URLs, secrets or archive contents in CI logs.
        raise SystemExit('Paired recovery stopped during ' + sys.argv[1] + '; no retry without reconciliation.') from None
