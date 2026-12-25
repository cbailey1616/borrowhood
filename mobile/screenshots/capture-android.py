"""Capture the same offline store scenes as iOS on disposable Android emulators."""
import hashlib
import io
import json
import os
from datetime import datetime, timezone
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import time

from PIL import Image

ROOT = Path(__file__).resolve().parent
SCENES = json.loads((ROOT / 'store-scenes.json').read_text())
PACKAGE = 'com.borrowhood.capture'
# Width and height in pixels, then density in dpi. The physical displays are
# configured before boot. No scaling or cropping is applied to the output PNGs.
PROFILES = {'phone': (1080, 1920, 420), 'tablet7': (1200, 1920, 320), 'tablet10': (1600, 2560, 300)}
SERIAL = 'emulator-5554'


def adb(*args, timeout=60):
    return subprocess.check_output(['adb', '-s', SERIAL, *args], timeout=timeout)


def setup_avd(directory, name, dimensions):
    width, height, dpi = dimensions
    subprocess.run(['avdmanager', 'create', 'avd', '--name', name, '--package', os.environ['SYSTEM_IMAGE'],
                    '--path', str(directory), '--device', 'pixel_5'], input=b'no\n', check=True, timeout=120)
    config = directory / 'config.ini'
    options = {
        'hw.lcd.width': width, 'hw.lcd.height': height, 'hw.lcd.density': dpi,
        'hw.initialOrientation': 'portrait', 'hw.keyboard': 'no', 'showDeviceFrame': 'no',
        'skin.dynamic': 'yes', 'skin.name': f'{width}x{height}', 'skin.path': f'{width}x{height}',
    }
    retained = [line for line in config.read_text().splitlines() if line.partition('=')[0].strip() not in options]
    config.write_text('\n'.join(retained + [f'{key}={value}' for key, value in options.items()]) + '\n')


def prepare_device(apk):
    adb('wait-for-device', timeout=180)
    deadline = time.monotonic() + 240
    while adb('shell', 'getprop', 'sys.boot_completed').strip() != b'1':
        if time.monotonic() > deadline:
            raise TimeoutError('Android did not finish booting')
        time.sleep(2)
    adb('shell', 'input', 'keyevent', 'KEYCODE_WAKEUP')
    adb('shell', 'wm', 'dismiss-keyguard')
    adb('shell', 'settings', 'put', 'system', 'screen_off_timeout', '1800000')
    adb('shell', 'settings', 'put', 'system', 'accelerometer_rotation', '0')
    adb('shell', 'settings', 'put', 'system', 'user_rotation', '0')
    adb('shell', 'cmd', 'uimode', 'night', 'no')
    # Present a consistent clock and notification-free system bar on this AVD.
    adb('shell', 'settings', 'put', 'global', 'sysui_demo_allowed', '1')
    for command in [('enter',), ('clock', '-e', 'hhmm', '0941'),
                    ('battery', '-e', 'level', '100', '-e', 'plugged', 'false'),
                    ('notifications', '-e', 'visible', 'false')]:
        adb('shell', 'am', 'broadcast', '-a', 'com.android.systemui.demo', '-e', 'command', *command)
    adb('install', str(apk), timeout=180)
    info = adb('shell', 'dumpsys', 'package', PACKAGE)
    if PACKAGE.encode() not in info or b'android.permission.INTERNET' in info:
        raise RuntimeError('Expected the network-disabled screenshot APK')


def capture_scene(route, size, seen):
    response = adb('shell', 'am', 'start', '-W', '-S', '-a', 'android.intent.action.VIEW',
                   '-d', 'bhcapture://screen/' + route, '-n', PACKAGE + '/.MainActivity')
    if b'Status: ok' not in response:
        raise RuntimeError(f'Could not launch {route}')
    # Allow the bundled photos, fonts, and navigation transitions to finish.
    time.sleep(12)
    windows = adb('shell', 'dumpsys', 'window').splitlines()
    if not any(b'mCurrentFocus' in line and PACKAGE.encode() in line for line in windows):
        raise RuntimeError(f'App not in foreground for {route}')
    image = Image.open(io.BytesIO(adb('exec-out', 'screencap', '-p'))).convert('RGB')
    if image.size != size:
        raise RuntimeError(f'Expected {size}, got {image.size}')
    # Ignore changing system chrome when checking for stuck navigation.
    width, height = size
    body = image.crop((0, height // 15, width, height - height // 15))
    digest = hashlib.sha256(body.tobytes()).digest()
    if digest in seen or body.convert('L').entropy() < 0.3:
        raise RuntimeError(f'Blank or duplicate {route} screen')
    seen.add(digest)
    return image


def capture_device(apk, output, profile, revision):
    width, height, density = PROFILES[profile]
    folder = output / profile
    folder.mkdir()
    manifest = []
    seen = set()
    prepare_device(apk)
    runtime = adb('shell', 'getprop', 'ro.build.version.release').decode().strip()
    if f'Physical density: {density}' not in adb('shell', 'wm', 'density').decode():
        raise RuntimeError(f'Unexpected density on {profile}')
    for filename, route in SCENES.items():
        print(f'Capturing {profile} {route}', flush=True)
        image = capture_scene(route, (width, height), seen)
        path = folder / (filename + '.png')
        image.save(path)
        manifest.append({
            'file': str(path.relative_to(output)), 'route': route, 'device': profile,
            'runtime': f'Android {runtime}', 'width': width, 'height': height, 'densityDpi': density,
            'mode': 'RGB', 'sha256': hashlib.sha256(path.read_bytes()).hexdigest(),
            'sourceCommit': revision, 'capturedAt': datetime.now(timezone.utc).isoformat(),
        })
    return manifest


def main(apk, output):
    revision = os.environ['GITHUB_SHA']
    output.mkdir(parents=True, exist_ok=False)
    manifest = []
    subprocess.run(['adb', 'start-server'], check=True)
    if SERIAL.encode() in subprocess.check_output(['adb', 'devices']):
        raise RuntimeError(f'{SERIAL} is already in use')
    for profile, dimensions in PROFILES.items():
        # Keep AVD state private to the job. Reclaim disk before starting the next device.
        with tempfile.TemporaryDirectory() as temp:
            os.environ['ANDROID_AVD_HOME'] = temp
            setup_avd(Path(temp) / (profile + '.avd'), profile, dimensions)
            emulator = subprocess.Popen([
                'emulator', '-avd', profile, '-port', '5554', '-accel', 'on', '-no-window',
                '-gpu', 'swiftshader_indirect', '-no-snapshot', '-no-boot-anim', '-no-audio',
                '-camera-back', 'none', '-camera-front', 'none', '-memory', '3072', '-cores', '2',
            ])
            try:
                manifest.extend(capture_device(apk, output, profile, revision))
            finally:
                emulator.terminate()
                try:
                    emulator.wait(timeout=30)
                except subprocess.TimeoutExpired:
                    emulator.kill()
                    emulator.wait()
    (output / 'capture-manifest.json').write_text(json.dumps(manifest, indent=2) + '\n')
    shutil.copyfile(ROOT / 'assets.json', output / 'photo-sources.json')


if __name__ == '__main__':
    main(Path(sys.argv[1]).resolve(), Path(sys.argv[2]).resolve())
