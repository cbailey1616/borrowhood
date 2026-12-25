"""Verify downloaded App Store and Play promotional galleries for one revision."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import struct

SCENES = json.loads(Path(__file__).with_name('store-scenes.json').read_text())
APPLE = {'iphone-pro-max': (1284, 2778), 'ipad-pro-13': (2064, 2752)}
GOOGLE = {'phone': (1080, 1920), 'tablet7': (1200, 1920), 'tablet10': (1600, 2560)}
APPLE_MODELS = {'iphone-pro-max': 'iPhone 13 Pro Max', 'ipad-pro-13': 'iPad Pro 13-inch (M4)'}

# Check the release contract independently of the renderer so identical mistakes
# in both galleries cannot silently pass.
SHARED = {
    '01-home': ['01-home'],
    '02-wanted': ['08-request', '15-comments'],
    '03-items': ['05-my-items'],
    '04-messages': ['07-thread'],
    '05-exchanges': ['04-exchange', '06-inbox'],
    '06-neighborhood': ['09-neighborhood', '10-friends'],
    '07-trust': ['11-profile', '12-ranks'],
    '08-give-sell': ['13-giveaway', '14-sale'],
}
APPLE_EXTRA = {'09-ideas': ['02-ideas'], '10-plans': ['03-plan']}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def check_png(path, size, digest):
    data = path.read_bytes()
    # The native files are separate artifacts. Only the promotional PNG bytes
    # are available here for direct hash and RGB header verification.
    header = b'\x89PNG\r\n\x1a\n' + struct.pack('>I4sIIBB', 13, b'IHDR', *size, 8, 2)
    require(data.startswith(header) and data.endswith(bytes.fromhex('00000000 49454e44 ae426082')),
            f'{path} must be a complete 8-bit RGB PNG at {size}')
    require(hashlib.sha256(data).hexdigest() == digest, f'{path} does not match its SHA-256')


def verify(root, store, devices, pages, commit):
    data = json.loads((root / 'promotional-manifest.json').read_text())
    require(data['store'] == store and data['pagesPerDevice'] == len(pages), f'Wrong gallery or page count in {root}')
    require({path.name for path in root.iterdir() if path.is_dir()} == set(devices), f'Wrong device folders in {root}')
    sources = data['nativeCaptureManifest']
    native = {row['file']: row for row in sources}
    expected = {f'{device}/{scene}.png' for device in devices for scene in SCENES}
    require(len(native) == len(sources) and set(native) == expected, f'Incomplete or duplicate native captures in {root}')
    for filename, row in native.items():
        device, scene = filename.split('/')
        route = SCENES[Path(scene).stem]
        require(row['device'] == APPLE_MODELS.get(device, device), f'Wrong native device for {filename}')
        if device in GOOGLE or 'route' in row:
            require(row.get('route') == route, f'Wrong native route for {filename}')
        revision = row.get('sourceCommit')
        require(revision and revision == commit, f'{filename} was captured at {revision}, expected {commit}')
        require((row['width'], row['height']) == devices[device] and row['mode'] == 'RGB', f'Wrong native format for {filename}')
        require(re.fullmatch('[a-f0-9]{64}', row['sha256']), f'Invalid native digest for {filename}')
    require(len({row['sha256'] for row in sources}) == len(sources), f'Duplicate native image hashes in {root}')

    files = data['promotionalFiles']
    ordered = [f'{device}/{name}.png' for device in devices for name in pages]
    require([row['file'] for row in files] == ordered, f'Wrong promotional filenames or order in {root}')
    actual = {str(p.relative_to(root)) for p in root.rglob('*') if p.is_file() and p.suffix.lower() == '.png'}
    require(actual == set(ordered), f'Unexpected or missing PNGs in {root} {sorted(actual ^ set(ordered))}')
    require(len({row['sha256'] for row in files}) == len(files), f'Duplicate promotional image hashes in {root}')
    for row in files:
        filename = row['file']
        device, name = filename.split('/')
        page = Path(name).stem
        require(row['device'] == device and row['page'] == int(page[:2]), f'Wrong page or device for {filename}')
        require((row['width'], row['height']) == devices[device], f'Wrong dimensions for {filename}')
        captures = pages[page]
        require(row['sourceCaptures'] == captures, f'Wrong scene selection for {filename}')
        paths = [f'{device}/{scene}.png' for scene in captures]
        require(row['sourceFiles'] == paths and all(path in native for path in paths), f'Wrong native sources for {filename}')
        check_png(root / filename, devices[device], row['sha256'])
    print(f'{store} verified {len(files)} pages from {len(native)} native captures at {commit}')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--apple', required=True, type=Path)
    parser.add_argument('--google', required=True, type=Path)
    parser.add_argument('--commit', required=True)
    args = parser.parse_args()
    try:
        verify(args.apple, 'App Store', APPLE, {**SHARED, **APPLE_EXTRA}, args.commit)
        verify(args.google, 'Play Store', GOOGLE, SHARED, args.commit)
    except (OSError, ValueError, KeyError, TypeError) as error:
        parser.error(str(error))
    print(f'All {len(SHARED)} shared pages match across {len(APPLE) + len(GOOGLE)} device galleries.')
