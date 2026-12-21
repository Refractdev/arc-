#!/usr/bin/env python3
"""Generate Reelo's iOS assets from the approved fourth brand mark (requires Pillow)."""
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parents[1]
assets = root / 'Arc' / 'Resources' / 'Assets.xcassets'
mark = Image.open(Path(__file__).with_name('reelo-mark.png')).convert('RGB')
mark.resize((1024, 1024), Image.Resampling.LANCZOS).save(assets / 'AppIcon.appiconset' / 'AppIcon-1024.png')
logo = mark.convert('RGBA')
pixels = logo.load()
for y in range(logo.height):
    for x in range(logo.width):
        r, g, b, _ = pixels[x, y]
        pixels[x, y] = (r, g, b, max(0, min(255, round((r - max(g, b) - 10) * 1.1))))
for scale, suffix in ((1, ''), (2, '@2x'), (3, '@3x')):
    logo.resize((120 * scale, 120 * scale), Image.Resampling.LANCZOS).save(
        assets / 'LaunchLogo.imageset' / f'LaunchLogo{suffix}.png')
