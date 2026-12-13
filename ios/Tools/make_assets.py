#!/usr/bin/env python3
"""Render the iOS Arc icon and its matching transparent launch logo."""

import math
import os
import struct
import zlib

BG = (13, 12, 16)
PORCELAIN = (250, 240, 219)
GOLD = (234, 165, 93)

CENTER_X = 256.0
CENTER_Y = 256.0
RADIUS = 123.0
OPENING = math.radians(49)


def clamp(value, low, high):
    return low if value < low else high if value > high else value


def arc_distance(px, py):
    x, y = px - CENTER_X, py - CENTER_Y
    if abs(math.atan2(y, x)) >= OPENING:
        return abs(math.hypot(x, y) - RADIUS) - 20
    return math.hypot(x - RADIUS * math.cos(OPENING), abs(y) - RADIUS * math.sin(OPENING)) - 20


def play_distance(px, py):
    # Signed distance to the three edges of a small playback wedge.
    x, y = px - CENTER_X, py - CENTER_Y
    return max(-29 - x, (abs(y) + 0.57 * x - 42) / math.hypot(1, 0.57))


def render(size, zoom, background):
    scale = size / 512.0 * zoom
    half = size / 2.0
    rows = []
    for y in range(size):
        row = bytearray()
        for x in range(size):
            u = CENTER_X + (x + 0.5 - half) / scale
            v = CENTER_Y + (y + 0.5 - half) / scale
            alpha_arc = clamp(0.5 - arc_distance(u, v) * scale, 0.0, 1.0)
            alpha_play = clamp(0.5 - play_distance(u, v) * scale, 0.0, 1.0)
            if background is None:
                if alpha_play >= alpha_arc:
                    color, alpha = GOLD, alpha_play
                else:
                    color, alpha = PORCELAIN, alpha_arc
                row.extend((color[0], color[1], color[2], int(round(alpha * 255))))
            else:
                glow = clamp(1 - math.hypot(u - 303, v - 115) / 430, 0, 1)
                for base, ivory, gold in zip(background, PORCELAIN, GOLD):
                    shade = (base + 15 * glow) * (1 - alpha_arc) + ivory * alpha_arc
                    row.append(round(shade * (1 - alpha_play) + gold * alpha_play))
        rows.append(row)
    return rows


def write_png(path, size, rows, alpha):
    raw = b"".join(b"\x00" + bytes(row) for row in rows)

    def chunk(tag, data):
        payload = tag + data
        return struct.pack(">I", len(data)) + payload + struct.pack(">I", zlib.crc32(payload) & 0xFFFFFFFF)

    header = struct.pack(">IIBBBBB", size, size, 8, 6 if alpha else 2, 0, 0, 0)
    blob = (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", header)
        + chunk(b"IDAT", zlib.compress(raw, 9))
        + chunk(b"IEND", b"")
    )
    with open(path, "wb") as handle:
        handle.write(blob)


def main():
    here = os.path.dirname(os.path.abspath(__file__))
    root = os.path.dirname(os.path.dirname(here))
    assets = os.path.join(root, "ios", "Arc", "Resources", "Assets.xcassets")

    icon_dir = os.path.join(assets, "AppIcon.appiconset")
    os.makedirs(icon_dir, exist_ok=True)
    write_png(os.path.join(icon_dir, "AppIcon-1024.png"), 1024, render(1024, 1.12, BG), alpha=False)

    logo_dir = os.path.join(assets, "LaunchLogo.imageset")
    os.makedirs(logo_dir, exist_ok=True)
    for scale, name in ((1, "LaunchLogo.png"), (2, "LaunchLogo@2x.png"), (3, "LaunchLogo@3x.png")):
        size = 120 * scale
        write_png(os.path.join(logo_dir, name), size, render(size, 1.24, None), alpha=True)

    print("icon and launch logo written")


if __name__ == "__main__":
    main()
