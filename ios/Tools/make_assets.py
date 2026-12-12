#!/usr/bin/env python3
"""Render the arc icon and launch logo from the brand geometry.

No external rasteriser is used: shapes are evaluated as signed distance
fields, which gives clean anti-aliased edges at any size. Geometry matches
public/icon.svg (512 x 512 viewBox).
"""

import math
import os
import struct
import zlib

BG = (8, 8, 10)
WHITE = (255, 255, 255)
BLUE = (74, 141, 255)

CENTER = (258.0, 256.0)
RADIUS = 140.0
HALF_STROKE = 24.0
ARC_START = 45.6
ARC_END = 314.4
CAP_A = (356.0, 156.0)
CAP_B = (356.0, 356.0)
TRIANGLE = ((228.0, 195.0), (336.0, 256.0), (228.0, 317.0))


def clamp(value, low, high):
    return low if value < low else high if value > high else value


def triangle_distance(px, py, a, b, c):
    def sub(p, q):
        return (p[0] - q[0], p[1] - q[1])

    def dot(p, q):
        return p[0] * q[0] + p[1] * q[1]

    def length(p):
        return math.hypot(p[0], p[1])

    def cross(o, p, q):
        return (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0])

    def segment(v, e):
        t = clamp(dot(v, e) / dot(e, e), 0.0, 1.0)
        return length((v[0] - e[0] * t, v[1] - e[1] * t))

    point = (px, py)
    edge_distance = min(
        segment(sub(point, a), sub(b, a)),
        segment(sub(point, b), sub(c, b)),
        segment(sub(point, c), sub(a, c)),
    )

    area = cross(a, b, c)
    signs = (cross(a, b, point), cross(b, c, point), cross(c, a, point))
    inside = all(sign * area >= 0 for sign in signs)
    return -edge_distance if inside else edge_distance


def arc_distance(px, py):
    dx = px - CENTER[0]
    dy = py - CENTER[1]
    radial = math.hypot(dx, dy)
    angle = math.degrees(math.atan2(dy, dx)) % 360.0
    distances = []
    if ARC_START <= angle <= ARC_END:
        distances.append(abs(radial - RADIUS))
    distances.append(math.hypot(px - CAP_A[0], py - CAP_A[1]))
    distances.append(math.hypot(px - CAP_B[0], py - CAP_B[1]))
    return min(distances) - HALF_STROKE


def render(size, scale, background):
    half = size / 2.0
    rows = []
    min_x = half - 220 * scale
    max_x = half + 220 * scale
    min_y = half - 220 * scale
    max_y = half + 220 * scale

    for y in range(size):
        row = bytearray()
        for x in range(size):
            if x < min_x or x > max_x or y < min_y or y > max_y:
                row.extend((background[0], background[1], background[2], 255) if background else (0, 0, 0, 0))
                continue

            bx = (x + 0.5 - half) / scale + 237.0
            by = (y + 0.5 - half) / scale + CENTER[1]

            alpha_arc = clamp(0.5 - arc_distance(bx, by) * scale, 0.0, 1.0)
            alpha_tri = clamp(0.5 - triangle_distance(bx, by, *TRIANGLE) * scale, 0.0, 1.0)

            if background is None:
                alpha = max(alpha_arc, alpha_tri)
                color = BLUE if alpha_tri >= alpha_arc else WHITE
                row.extend((
                    color[0], color[1], color[2],
                    int(round(alpha * 255)),
                ))
            else:
                red, green, blue = background
                red = red * (1 - alpha_arc) + WHITE[0] * alpha_arc
                green = green * (1 - alpha_arc) + WHITE[1] * alpha_arc
                blue = blue * (1 - alpha_arc) + WHITE[2] * alpha_arc

                red = red * (1 - alpha_tri) + BLUE[0] * alpha_tri
                green = green * (1 - alpha_tri) + BLUE[1] * alpha_tri
                blue = blue * (1 - alpha_tri) + BLUE[2] * alpha_tri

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


def main():
    here = os.path.dirname(os.path.abspath(__file__))
    root = os.path.dirname(here)
    assets = os.path.join(root, "Arc", "Resources", "Assets.xcassets")

    icon_dir = os.path.join(assets, "AppIcon.appiconset")
    os.makedirs(icon_dir, exist_ok=True)
    icon_size = 1024
    write_png(
        os.path.join(icon_dir, "AppIcon-1024.png"),
        icon_size,
        render(icon_size, icon_size / 512.0 * 1.08, BG),
    )

    logo_dir = os.path.join(assets, "LaunchLogo.imageset")
    os.makedirs(logo_dir, exist_ok=True)
    for scale, name in ((1, "LaunchLogo.png"), (2, "LaunchLogo@2x.png"), (3, "LaunchLogo@3x.png")):
        size = 120 * scale
        write_png(
            os.path.join(logo_dir, name),
            size,
            render(size, size / 512.0 * 1.08, None),
        )

    print("icon and launch logo written")


if __name__ == "__main__":
    main()
