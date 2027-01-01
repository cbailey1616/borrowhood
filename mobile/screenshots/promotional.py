"""Build matching store artwork from each platform's own native captures."""
import argparse
import hashlib
import json
from functools import lru_cache
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

MOBILE = Path(__file__).resolve().parents[1]
FONTS = MOBILE / 'node_modules/@expo-google-fonts/dm-sans'
APPLE = {'iphone-pro-max': (1284, 2778), 'ipad-pro-13': (2064, 2752)}
ANDROID = {'phone': (1080, 1920), 'tablet7': (1200, 1920), 'tablet10': (1600, 2560)}
PARCHMENT, INK, GREEN = '#F3EBDD', '#343E35', '#42594C'

# Source names follow store-scenes.json. Marketing page numbers follow the
# selected page order, independently of the native capture sequence.
SHARED = [
    ('home', 'More nearby.\nLess to buy.', 'Borrow, find giveaways, or buy from neighbors.', ['01-home']),
    ('wanted', 'Need something?\nAsk around.', 'Post a wanted request and hear from neighbors.', ['08-request', '15-comments']),
    ('items', 'Your things,\nall together.', 'Manage items, wanted posts, requests, and saved finds.', ['05-my-items']),
    ('messages', 'Keep the details\nin the thread.', 'Arrange the handoff with replies, photos, and reactions.', ['07-thread']),
    ('exchanges', 'Know what\nhappens next.', 'Track requests, pickups, and returns in one place.', ['04-exchange', '06-inbox']),
    ('neighborhood', 'A neighborhood\nthat shares.', 'Find your neighborhood, chat, and connect with friends.', ['09-neighborhood', '10-friends']),
    ('trust', 'Get to know\nyour neighbors.', 'Identity verification, endorsements, and community ranks.', ['11-profile', '12-ranks']),
    ('give-sell', 'Pass it on.\nMake room.', 'Give things a new home or list them for sale.', ['13-giveaway', '14-sale']),
]
APPLE_EXTRA = [
    ('ideas', 'Make a little\nhappen.', 'Friendly ideas for projects, outings, and everyday life.', ['02-ideas']),
    ('plans', 'Your idea.\nYour checklist.', 'Create a plan, add what you need, and find it nearby.', ['03-plan']),
]


@lru_cache(maxsize=None)
def font(weight, size):
    face = '700Bold' if weight == 700 else '400Regular'
    return ImageFont.truetype(str(FONTS / face / f'DMSans_{face}.ttf'), size)


def wrap(draw, text, face, width):
    line = ''
    for word in text.split():
        candidate = (line + ' ' + word).strip()
        if line and draw.textlength(candidate, font=face) > width:
            yield line
            line = word
        else:
            line = candidate
    yield line


def render(size, phone, title, subtitle, sources, logo):
    w, h = size
    scale = w / 1284
    paired = len(sources) == 2
    canvas = Image.new('RGB', size, PARCHMENT)
    draw = ImageDraw.Draw(canvas)
    draw.ellipse((-w * .35, h * .8, w * .85, h * 1.18), fill='#DCE5D5')
    draw.ellipse((w * .45, h * .83, w * 1.5, h * 1.23), fill='#C4D2B8')
    draw.ellipse((w * .81, 50 * scale, w * 1.08, 400 * scale), fill='#EDDEC0')
    margin = int(76 * scale)
    canvas.paste(logo, (margin, int(63 * scale)))
    draw.text((margin + int(86 * scale), int(68 * scale)), 'Borrowhood', font=font(700, int(37 * scale)), fill=GREEN)
    headline = font(700, int((90 if phone or not paired else 80) * scale))
    y = int(180 * scale)
    for line in title.split('\n'):
        draw.text((margin, y), line, font=headline, fill=INK)
        y += int(headline.size * 1.08)
    y += int(26 * scale)
    sub = font(400, int(33 * scale))
    for line in wrap(draw, subtitle, sub, w - 2 * margin):
        draw.text((margin, y), line, font=sub, fill='#5D6659')
        y += int(sub.size * 1.3)

    top, bottom = y + int(75 * scale), h - int(85 * scale)
    stagger = int(170 * scale) if paired and phone else 0
    gap = int(44 * scale)
    edge = int(30 * scale) if phone else margin
    max_width = (w - 2 * edge - gap) // 2 if paired else w - 2 * margin
    max_height = bottom - top - stagger
    ratio = min(max_width / w, max_height / h)
    sw, sh = int(w * ratio), int(h * ratio)
    left = (w - (2 * sw + gap if paired else sw)) // 2
    if paired:
        top += (max_height - sh) // 3
    radius, pad = int(44 * scale), int(10 * scale)
    mask = Image.new('L', (sw, sh))
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, sw, sh), radius, fill=255)
    for index, path in enumerate(sources):
        with Image.open(path) as shot:
            if shot.size != size:
                raise ValueError(f'Expected {size} for {path}, got {shot.size}')
            scaled = shot.convert('RGB').resize((sw, sh), Image.Resampling.LANCZOS)
        x, sy = left + index * (sw + gap), top + index * stagger
        shadow = Image.new('L', size)
        ImageDraw.Draw(shadow).rounded_rectangle(
            (x - pad, sy - pad + 15, x + sw + pad, sy + sh + pad + 15), radius + pad, fill=50)
        canvas.paste((46, 60, 42), (0, 0, w, h), shadow.filter(ImageFilter.GaussianBlur(int(22 * scale))))
        draw.rounded_rectangle((x - pad, sy - pad, x + sw + pad, sy + sh + pad), radius + pad, fill=GREEN)
        canvas.paste(scaled, (x, sy), mask)
    return canvas


def build(source, output, android=False):
    if source.resolve() == output.resolve():
        raise ValueError('Keep marketing pages in a separate directory from native captures')
    devices = ANDROID if android else APPLE
    store = 'Play Store' if android else 'App Store'
    slides = SHARED if android else SHARED + APPLE_EXTRA
    phone = 'phone' if android else 'iphone-pro-max'
    native = json.loads((source / 'capture-manifest.json').read_text())
    manifest = []
    columns = len(slides) // 2
    thumb_w = 300
    thumb_h = round(devices[phone][1] / devices[phone][0] * thumb_w)
    board = Image.new('RGB', (columns * thumb_w, 2 * thumb_h), PARCHMENT)
    pages = []
    for device, size in devices.items():
        directory = output / device
        directory.mkdir(parents=True, exist_ok=True)
        with Image.open(MOBILE / 'src/assets/icon.png') as icon:
            logo = icon.convert('RGB')
        side = int(68 * size[0] / 1284)
        logo.thumbnail((side, side))
        for page, (slug, title, subtitle, shots) in enumerate(slides, 1):
            captures = [source / device / (name + '.png') for name in shots]
            canvas = render(size, device == phone, title, subtitle, captures, logo)
            target = directory / f'{page:02d}-{slug}.png'
            canvas.save(target, optimize=True)
            manifest.append({
                'file': str(target.relative_to(output)), 'device': device, 'page': page,
                'width': size[0], 'height': size[1], 'sourceCaptures': shots,
                'sourceFiles': [str(path.relative_to(source)) for path in captures],
                'sha256': hashlib.sha256(target.read_bytes()).hexdigest(),
            })
            if device == phone:
                canvas.thumbnail((thumb_w, thumb_h))
                board.paste(canvas, (((page - 1) % columns) * thumb_w, ((page - 1) // columns) * thumb_h))
                pages.append(f'{target.name}  {title.replace(chr(10), " ")} — {subtitle}')
    board.save(output / f'Borrowhood-{store.replace(" ", "-")}-Overview.jpg', quality=94)
    (output / 'promotional-manifest.json').write_text(json.dumps({
        'store': store, 'pagesPerDevice': len(slides), 'nativeCaptureManifest': native,
        'promotionalFiles': manifest,
    }, indent=2) + '\n')
    dimensions = '\n'.join(f'{device}  {w} × {h} PNG' for device, (w, h) in devices.items())
    (output / 'README.txt').write_text(
        f'Borrowhood {store} promotional pictures\n\n{len(slides)} pages per device, in upload order.\n'
        f'{dimensions}\n\nBuilt from native app captures with fictional sample data.\n'
        'Review each device folder separately and select its matching images.\n\n' +
        '\n'.join(pages) + '\n\nThe overview is for review only. The manifest records source files and image hashes.\n')
    print(f'Created {len(manifest)} {store} promotional PNGs and overview.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('--android', action='store_true', help='Use native Android phone and tablet captures for Play')
    args = parser.parse_args()
    build(args.source, args.output, args.android)
