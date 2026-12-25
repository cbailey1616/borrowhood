"""Prepare a new disposable screenshot project. Never modify release inputs."""
import json
from pathlib import Path
import shutil
import sys


def stage(mobile, destination):
    if destination.is_relative_to(mobile):
        raise ValueError('Stage outside the mobile checkout')
    destination.mkdir(parents=True, exist_ok=False)
    # Exclude real native projects, signing keys, service configs and .env files.
    for folder in ('src', 'assets', 'plugins', 'screenshots'):
        shutil.copytree(mobile / folder, destination / folder)
    for filename in ('package.json', 'package-lock.json', 'app.json', 'babel.config.js', 'metro.config.js'):
        shutil.copyfile(mobile / filename, destination / filename)

    package_file = destination / 'package.json'
    package = json.loads(package_file.read_text())
    package['main'] = 'screenshots/index.android.js'
    package_file.write_text(json.dumps(package, indent=2))

    app_file = destination / 'app.json'
    app = json.loads(app_file.read_text())
    expo = app['expo']
    expo['scheme'] = 'bhcapture'
    android = expo['android']
    android['package'] = 'com.borrowhood.capture'
    android.pop('googleServicesFile', None)
    android.setdefault('blockedPermissions', []).append('android.permission.INTERNET')
    app_file.write_text(json.dumps(app, indent=2))

    # Force the same isolated fixture replacements as the iOS simulator target.
    metro = destination / 'metro.config.js'
    config = metro.read_text()
    for expected in ('BORROWHOOD_SCREENSHOTS', 'screenshots/api.js', 'screenshots/AuthContext.js'):
        if expected not in config:
            raise ValueError('Expected offline Metro configuration was not found')
    metro.write_text("process.env.BORROWHOOD_SCREENSHOTS = '1';\n" + config)


if __name__ == '__main__':
    stage(Path(__file__).resolve().parents[1], Path(sys.argv[1]).resolve())
