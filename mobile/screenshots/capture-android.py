"""Capture the same offline store scenes as iOS on disposable Android emulators."""
import hashlib
import io
import json
import os
from datetime import datetime, timezone
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import time
from xml.etree import ElementTree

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


# A short two-column checklist or list can occupy only the top of a 10" tablet.
# Require visible controls from the specific offline scene as well as dense pixels
# in that region. Never crop the store image or accept repeated screen bodies.
SPARSE_SCENES = {
    'plan': ('A little home refresh', 'Your checklist', 'Edit checklist'),
    'friends': ('Friends', 'Requests', 'Search'),
    'comments': ('View original post', 'Comment options for Jamie', 'Comment options for Taylor'),
}


def populated_tablet(route, image):
    labels = SPARSE_SCENES.get(route)
    if not labels:
        return False
    path = '/data/local/tmp/borrowhood-screen.xml'
    try:
        adb('shell', 'rm', '-f', path)
        adb('shell', 'uiautomator', 'dump', path, timeout=15)
        hierarchy = ElementTree.fromstring(adb('exec-out', 'cat', path))
    except (subprocess.SubprocessError, ElementTree.ParseError):
        return False
    visible = set()
    for node in hierarchy.iter('node'):
        if node.get('package') != PACKAGE or node.get('visible-to-user') == 'false':
            continue
        bounds = re.findall(r'-?\d+', node.get('bounds', ''))
        if len(bounds) != 4:
            continue
        x, y, right, bottom = map(int, bounds)
        words = set(labels).intersection((node.get('text'), node.get('content-desc')))
        if words and 0 <= x < right <= image.width and 0 <= y < bottom <= image.height:
            # Android accessibility geometry is in full-screen pixels. Check
            # actual ink inside the label box, even if the layout tree is stale.
            if image.crop((x, y, right, bottom)).convert('L').entropy() >= 0.3:
                visible.update(words)
    return visible.issuperset(labels)


def capture_scene(route, size, seen, diagnostics):
    width, height = size
    for attempt in range(2):
        image = last = None
        response = adb('shell', 'am', 'start', '-W', '-S', '-a', 'android.intent.action.VIEW',
                       '-d', 'bhcapture://screen/' + route, '-n', PACKAGE + '/.MainActivity')
        if b'Status: ok' not in response:
            reason = 'launch failed'
            continue
        # Wait for the real app and two settled frames. Cold-start once more
        # if the emulator stalls or the previous screen is still visible.
        for sample in range(7):
            time.sleep(10 if sample == 0 else 2)
            windows = adb('shell', 'dumpsys', 'window').splitlines()
            if not any(b'mCurrentFocus' in line and PACKAGE.encode() in line for line in windows):
                reason = 'app not in foreground'
                last = None
                continue
            image = Image.open(io.BytesIO(adb('exec-out', 'screencap', '-p'))).convert('RGB')
            if image.size != size:
                raise RuntimeError(f'Expected {size}, got {image.size}')
            body = image.crop((0, height // 15, width, height - height // 15))
            digest = hashlib.sha256(body.tobytes()).digest()
            gray = body.convert('L')
            entropy = gray.entropy()
            if digest in seen:
                reason = f'duplicate of {seen[digest]}'
            elif digest != last:
                reason = 'waiting for stable frame'
            elif entropy < 0.3 and not (size == PROFILES['tablet10'][:2] and populated_tablet(route, image)):
                reason = 'blank or missing expected visible content'
            else:
                print(f'Accepted {route} after {sample + 1} frames (entropy {entropy:.3f})', flush=True)
                seen[digest] = route
                return image
            last = digest
            print(f'{route} attempt {attempt + 1}, frame {sample + 1}: {reason} (entropy {entropy:.3f})', flush=True)
        if image is not None:
            diagnostics.mkdir(parents=True, exist_ok=True)
            image.save(diagnostics / f'{route}-attempt-{attempt + 1}.png')
    raise RuntimeError(f'{route} failed after two launches: {reason}')


def capture_device(apk, output, profile, revision):
    width, height, density = PROFILES[profile]
    folder = output / profile
    folder.mkdir()
    manifest = []
    seen = {}
    prepare_device(apk)
    runtime = adb('shell', 'getprop', 'ro.build.version.release').decode().strip()
    if f'Physical density: {density}' not in adb('shell', 'wm', 'density').decode():
        raise RuntimeError(f'Unexpected density on {profile}')
    for filename, route in SCENES.items():
        print(f'Capturing {profile} {route}', flush=True)
        image = capture_scene(route, (width, height), seen, output.parent / 'play-diagnostics' / profile)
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
