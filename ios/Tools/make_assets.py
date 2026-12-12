#!/usr/bin/env python3
"""Render the arc mark (an eye with a red pupil) and launch logo.

No external rasteriser is used: shapes are evaluated as signed distance
fields, which gives clean anti-aliased edges at any size. Geometry is
expressed in the same 512 x 512 viewBox as public/icon.svg.
"""

import math
import os
import struct
import zlib

BG = (8, 8, 10)
WHITE = (255, 255, 255)
RED = (229, 9, 20)

CENTER_X = 256.0
CENTER_Y = 256.0
TIP = 178.0
LID_AXIS = math.sqrt(TIP * TIP + 136.0 * 136.0)
LID_HALF_STROKE = 17.0
PUPIL_RADIUS = 40.0


def clamp(value, low, high):
    return low if value < low else high if value > high else value


def eye_distance(px, py):
    """Outline of the almond formed by two intersecting circles."""
    upper = math.hypot(px - CENTER_X, py - (CENTER_Y + 136.0)) - LID_AXIS
    lower = math.hypot(px - CENTER_X, py - (CENTER_Y - 136.0)) - LID_AXIS
    return abs(max(upper, lower)) - LID_HALF_STROKE


def pupil_distance(px, py):
    return math.hypot(px - CENTER_X, py - CENTER_Y) - PUPIL_RADIUS


def render(size, zoom, background, eye_color=WHITE, pupil_color=RED):
    scale = size / 512.0 * zoom
    half = size / 2.0
    rows = []
    for y in range(size):
        row = bytearray()
        for x in range(size):
            u = CENTER_X + (x + 0.5 - half) / scale
            v = CENTER_Y + (y + 0.5 - half) / scale
            alpha_eye = clamp(0.5 - eye_distance(u, v) * scale, 0.0, 1.0)
            alpha_pupil = clamp(0.5 - pupil_distance(u, v) * scale, 0.0, 1.0)
            if background is None:
                if alpha_pupil >= alpha_eye:
                    color, alpha = pupil_color, alpha_pupil
                else:
                    color, alpha = eye_color, alpha_eye
                row.extend((color[0], color[1], color[2], int(round(alpha * 255))))
            else:
                red, green, blue = background
                red = red * (1 - alpha_eye) + eye_color[0] * alpha_eye
                green = green * (1 - alpha_eye) + eye_color[1] * alpha_eye
                blue = blue * (1 - alpha_eye) + eye_color[2] * alpha_eye
                red = red * (1 - alpha_pupil) + pupil_color[0] * alpha_pupil
                green = green * (1 - alpha_pupil) + pupil_color[1] * alpha_pupil
                blue = blue * (1 - alpha_pupil) + pupil_color[2] * alpha_pupil
                row.extend((int(round(red)), int(round(green)), int(round(blue)), 255))
        rows.append(row)
    return rows


def write_png(path, size, rows):
    raw = b"".join(b"\x00" + bytes(row) for row in rows)

    def chunk(tag, data):
        payload = tag + data
        return struct.pack(">I", len(data)) + payload + struct.pack(">I", zlib.crc32(payload) & 0xFFFFFFFF)

    header = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    blob = (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", header)
        + chunk(b"IDAT", zlib.compress(raw, 9))
        + chunk(b"IEND", b"")
    )
    with open(path, "wb") as handle:
        handle.write(blob)


ICON_SVG = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <rect width="512" height="512" rx="116" fill="#08080A"/>
  <path d="M78 256C140 168 372 168 434 256C372 344 140 344 78 256Z" fill="none" stroke="#FFFFFF" stroke-width="34" stroke-linejoin="round"/>
  <circle cx="256" cy="256" r="40" fill="#E50914"/>
</svg>
"""


def main():
    here = os.path.dirname(os.path.abspath(__file__))
    root = os.path.dirname(os.path.dirname(here))
    assets = os.path.join(root, "ios", "Arc", "Resources", "Assets.xcassets")

    icon_dir = os.path.join(assets, "AppIcon.appiconset")
    os.makedirs(icon_dir, exist_ok=True)
    write_png(os.path.join(icon_dir, "AppIcon-1024.png"), 1024, render(1024, 1.0, BG))

    logo_dir = os.path.join(assets, "LaunchLogo.imageset")
    os.makedirs(logo_dir, exist_ok=True)
    for scale, name in ((1, "LaunchLogo.png"), (2, "LaunchLogo@2x.png"), (3, "LaunchLogo@3x.png")):
        size = 120 * scale
        write_png(os.path.join(logo_dir, name), size, render(size, 1.0, None))

    public = os.path.join(root, "public")
    os.makedirs(public, exist_ok=True)
    with open(os.path.join(public, "icon.svg"), "w") as handle:
        handle.write(ICON_SVG)
    write_png(os.path.join(public, "apple-touch-icon.png"), 180, render(180, 1.0, BG))
    write_png(os.path.join(public, "pwa-192x192.png"), 192, render(192, 1.0, BG))
    write_png(os.path.join(public, "pwa-512x512.png"), 512, render(512, 1.0, BG))
    write_png(os.path.join(public, "pwa-maskable-512x512.png"), 512, render(512, 0.74, BG))

    print("icon and launch logo written")


if __name__ == "__main__":
    main()
