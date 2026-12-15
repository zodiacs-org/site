"""The homepage hero clip with the Cancer circle's glyph laid level (the v6 film's source).

The approved clip (Higgsfield job e50a3bc1-8ced-4f28-9d43-e2ab47698965, Kling 3.0,
3840 x 2160, 121 frames at 24 fps) was made from the picture approved on
2026-12-09, whose Cancer circle carries the canonical glyph turned 31 degrees,
which reads as the number 69. scripts/build-hero-picture.mjs lays the glyph again
on the picture, level with the circle's long axis; this script does the same on
every frame of the clip, so the film keeps the approved camera move and light and
needs no new generation:

  1. It follows the Cancer circle from the first frame through the clip: one
     homography a frame, fitted on the circle and the band round it (ECC on the
     luma).
  2. In each frame it fills the generated glyph in from that frame's own enamel
     round it, so the light, the glint that crosses the circle and the grain are
     that frame's, and
  3. lays the canonical glyph (public/assets/sdk/zodiac-icons/circle/cancer.png)
     where the picture script lays it, carried into the frame by that frame's
     homography, in that frame's ink and with the edge the generated glyph has in
     that frame, measured on it: under the glint the new glyph pales and thins as
     the generated one does.

Only pixels inside the Cancer circle change. The frames are decoded as the clip
stores them (YUV 4:2:0), only the changed samples are written, and the result is
encoded losslessly (H.264, qp 0), so every other pixel of every frame decodes
exactly as the approved clip's does; the script checks that before it finishes.

  python3 scripts/build-hero-clip-cancer.py --source <approved clip.mp4> --out <clip.mp4> [--report <report.json>]

Requires python3 with numpy and opencv-python-headless (pip install numpy
opencv-python-headless) and ffmpeg; neither the clip nor the result is in the
repository. scripts/build-hero-film.mjs cuts the film and its posters from the
result, and docs/platform/zodiacs-ai/CARD-ART.md ("Homepage hero film") has the
steps.
"""
import argparse
import json
import os
import subprocess
import sys
import tempfile

import cv2
import numpy as np

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))

# The approved clip.
CLIP = {'width': 3840, 'height': 2160, 'frames': 121, 'fps': 24}
# The picture the clip was made from, and its Cancer circle and glyph as scripts/build-hero-picture.mjs lays them
# (its CANCER): the enamel's ellipse in the picture's pixels (centre, semi-axes, tilt of the long axis in degrees), the
# glyph's turn from the long axis, its size against the icon's and how far each side of its strokes is widened.
PICTURE_WIDTH = 10880
CANCER = {'icon': 'public/assets/sdk/zodiac-icons/circle/cancer.png', 'cx': 4787, 'cy': 3403, 'a': 378.2, 'b': 293,
          'tilt': -5.7, 'turn': 0, 'scale': 1.196, 'widen': 0.006}
# Following the circle: the window round it in the first frame (half width and half height, in pixels) that ECC fits
# each frame's homography on, and ECC's iterations, tolerance and smoothing.
TRACK = {'half_width': 260, 'half_height': 220, 'iterations': 300, 'eps': 1e-8, 'blur': 5}
# Then each frame's homography is moved by the generated glyph's own offset from it, found by ECC (translation) on the
# glyph's darkness, twice, the offsets smoothed over this many frames (gaussian sigma): where the glint crosses the
# band the fit on the band drifts by up to half a pixel, and the new glyph has to move with the circle's own glyph.
FOLLOW = {'rounds': 2, 'frames': 1.0, 'edge': 2.0}
# The patch, in the clip's pixels.
PATCH = {
    'reach': 4.5,          # the generated glyph and its edge reach this far from its edge: replaced outright
    'ring': 10.0,          # and its light halo this far: the light there is carried in again, the grain kept
    'margin': 1.5,         # the enamel the light is carried in from starts this far beyond, and as far from any speck
    'dark': 0.58,          # dark: below this share of the enamel's brightness (above black), as the picture script
    'glyph_area': 250,     # the generated glyph: dark shapes larger than this (the small specks stay)
    'fill_sigma': 3.5,     # the enamel round it, smoothed (normalized convolution, with a pass three times wider)
    'harmonic_iterations': 400,  # and carried in as the smoothest surface that meets it (Laplace's equation)
    'harmonic_omega': 1.9,
    'ink_sigma': 21.4,     # the generated glyph's ink, carried across the circle (0.16 of its radius)
    'core': 2.0,           # the ink is read this far inside the generated glyph's edge
    'grain_step': 25,      # under the glyph the grain is taken from this far away in twelve directions (0.19 of the radius)
    'grain_blur': 1.0,
    'profile_bin': 0.25,   # the generated glyph's edge, measured in each frame by distance from its edge,
    'profile_from': -6.0,  # from inside its strokes out to the ring,
    'profile_frames': 1.0, # and smoothed over this many frames (gaussian sigma)
    'supersample': 5,      # the glyphs' shapes are drawn at five samples a pixel each way
}


def sh(cmd):
    return subprocess.run(cmd, check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE).stdout.decode()


def probe(path):
    out = json.loads(sh(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-count_frames', '-show_entries',
                         'stream=width,height,pix_fmt,r_frame_rate,nb_read_frames', '-of', 'json', path]))['streams'][0]
    return {'width': out['width'], 'height': out['height'], 'pix_fmt': out['pix_fmt'],
            'fps': out['r_frame_rate'], 'frames': int(out['nb_read_frames'])}


class Frames:
    """The clip's frames as stored, YUV 4:2:0, in one raw file."""

    def __init__(self, path, mode='r'):
        self.w, self.h = CLIP['width'], CLIP['height']
        self.size = self.w * self.h * 3 // 2
        self.data = np.memmap(path, dtype=np.uint8, mode=mode)

    def planes(self, i):
        f = self.data[i * self.size:(i + 1) * self.size]
        n, q = self.w * self.h, self.w * self.h // 4
        return (f[:n].reshape(self.h, self.w), f[n:n + q].reshape(self.h // 2, self.w // 2),
                f[n + q:].reshape(self.h // 2, self.w // 2))


def gauss(img, sigma):
    return cv2.GaussianBlur(img, (0, 0), sigmaX=sigma, sigmaY=sigma, borderType=cv2.BORDER_REPLICATE)


def spread(weight, values, sigma, wide=0.0, fallback=0.0):
    """Carries values from where weight is 1 into where it is 0 (normalized convolution), as the picture script."""
    wv = values * weight
    a, b = gauss(wv, sigma), gauss(weight, sigma)
    if wide:
        return (a + 0.02 * gauss(wv, wide * sigma)) / (b + 0.02 * gauss(weight, wide * sigma) + 1e-9)
    return (a + 0.01 * fallback) / (b + 0.01)


def apply(m, x, y):
    w = m[2, 0] * x + m[2, 1] * y + m[2, 2]
    return (m[0, 0] * x + m[0, 1] * y + m[0, 2]) / w, (m[1, 0] * x + m[1, 1] * y + m[1, 2]) / w


def translate(x, y):
    return np.array([[1, 0, x], [0, 1, y], [0, 0, 1]], dtype=np.float64)


S = CLIP['width'] / PICTURE_WIDTH
CX, CY, A, B = CANCER['cx'] * S, CANCER['cy'] * S, CANCER['a'] * S, CANCER['b'] * S
TILT = np.radians(CANCER['tilt'])


def unit(x, y):
    """A first-frame pixel (index coordinates) in the circle's own frame, where the enamel's edge is the unit circle."""
    dx, dy = x + 0.5 - CX, y + 0.5 - CY
    return (dx * np.cos(TILT) + dy * np.sin(TILT)) / A, (-dx * np.sin(TILT) + dy * np.cos(TILT)) / B


def icon_shape():
    """The icon's dark shape at 2048 pixels, widened as the picture script widens it."""
    icon = cv2.imread(os.path.join(ROOT, CANCER['icon']), cv2.IMREAD_UNCHANGED)
    big = cv2.resize(icon, (2048, 2048), interpolation=cv2.INTER_CUBIC).astype(np.float64)
    shape = (big[..., 3] > 128) & (big[..., :3].mean(-1) < 105)
    to_shape = cv2.distanceTransform((~shape).astype(np.uint8), cv2.DIST_L2, cv2.DIST_MASK_PRECISE)
    ir = 471.5 / 1024
    return to_shape <= CANCER['widen'] / CANCER['scale'] * ir * 2048


def signed_distance(shape, k):
    """Each pixel centre's distance to the edge of a shape drawn at k samples a pixel, negative inside, in pixels."""
    shape = shape.astype(np.uint8)
    inside = cv2.distanceTransform(shape, cv2.DIST_L2, cv2.DIST_MASK_PRECISE)
    outside = cv2.distanceTransform(1 - shape, cv2.DIST_L2, cv2.DIST_MASK_PRECISE)
    sd = np.where(shape > 0, -(inside - 0.5), outside - 0.5) / k
    return sd[k // 2::k, k // 2::k]


def box_for(m):
    """The frame's pixels round the circle (an even box, so the 4:2:0 chroma lines up)."""
    t = np.linspace(0, 2 * np.pi, 360, endpoint=False)
    u, v = 1.08 * np.cos(t), 1.08 * np.sin(t)
    dx, dy = u * A * np.cos(TILT) - v * B * np.sin(TILT), u * A * np.sin(TILT) + v * B * np.cos(TILT)
    x, y = apply(m, CX + dx - 0.5, CY + dy - 0.5)
    x0, y0 = int(np.floor(x.min())) - 8, int(np.floor(y.min())) - 8
    x0, y0 = x0 - x0 % 2, y0 - y0 % 2
    w, h = int(np.ceil(x.max())) + 8 - x0, int(np.ceil(y.max())) + 8 - y0
    return x0, y0, w + w % 2, h + h % 2


def track(frames):
    """Each frame's homography from the first frame's pixels to its own, fitted on the circle and the band round it."""
    y0, _, _ = frames.planes(0)
    x0, top = int(CX) - TRACK['half_width'], int(CY) - TRACK['half_height']
    template = y0[top:top + 2 * TRACK['half_height'], x0:x0 + 2 * TRACK['half_width']].astype(np.float32)
    crit = (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, TRACK['iterations'], TRACK['eps'])
    hs, ccs = [], []
    for i in range(CLIP['frames']):
        pred = np.eye(3) if i == 0 else hs[-1] if i == 1 else hs[-1] @ np.linalg.inv(hs[-2]) @ hs[-1]
        warp = pred @ translate(x0, top)
        warp = (warp / warp[2, 2]).astype(np.float32)
        y, _, _ = frames.planes(i)
        cc, warp = cv2.findTransformECC(template, y.astype(np.float32), warp, cv2.MOTION_HOMOGRAPHY, crit, None, TRACK['blur'])
        m = warp.astype(np.float64) @ translate(-x0, -top)
        hs.append(m / m[2, 2])
        ccs.append(float(cc))
    return hs, ccs


def offsets(frames, geometry, hs):
    """The generated glyph's offset (x, y in pixels) in each frame from where the homography puts it."""
    crit = (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 200, 1e-6)
    out = []
    for i, m in enumerate(hs):
        f = geometry.frame(m)
        bx, by, bw, bh = f['box']
        P = frames.planes(i)[0][by:by + bh, bx:bx + bw].astype(np.float64)
        sd = f['old']
        plain = ((f['r'] < 0.93) & (sd > 9) & (f['to_speck'] > 6)).astype(np.float64)
        low = spread(plain, P, 4, 3)
        ink = float(np.median(P[sd < -3]))
        dark = np.clip((low - P) / np.maximum(low - ink, 1), -0.5, 1.5).astype(np.float32)
        expected = gauss(np.clip(0.5 - sd / FOLLOW['edge'], 0, 1).astype(np.float32), 0.7)
        warp = np.eye(2, 3, dtype=np.float32)
        _, warp = cv2.findTransformECC(expected, dark, warp, cv2.MOTION_TRANSLATION, crit, (f['r'] < 0.9).astype(np.uint8), 3)
        out.append((float(warp[0, 2]), float(warp[1, 2])))
    return np.array(out)


def follow(frames, geometry, hs):
    """Each frame's homography moved by the generated glyph's own offset from it, smoothed over neighbouring frames."""
    kernel = np.exp(-0.5 * (np.arange(-3, 4) / FOLLOW['frames']) ** 2)
    kernel /= kernel.sum()
    for _ in range(FOLLOW['rounds']):
        d = offsets(frames, geometry, hs)
        padded = np.concatenate([d[:1].repeat(3, 0), d, d[-1:].repeat(3, 0)])
        d = np.array([kernel @ padded[i:i + 7] for i in range(len(d))])
        hs = [translate(dx, dy) @ m for (dx, dy), m in zip(d, hs)]
    return hs


class Geometry:
    """What the first frame says about the circle: the generated glyph's shape and the dark specks."""

    def __init__(self, frames):
        k = PATCH['supersample']
        self.box = box_for(np.eye(3))
        bx, by, bw, bh = self.box
        y, _, _ = frames.planes(0)
        L = y[by:by + bh, bx:bx + bw].astype(np.float64)
        ys, xs = np.mgrid[by:by + bh, bx:bx + bw].astype(np.float64)
        u, v = unit(xs, ys)
        r = np.hypot(u, v)
        enamel = np.sort(L[r < 0.85])[int((r < 0.85).sum() * 0.6)]
        dark = ((r < 0.95) & (L - 16 < PATCH['dark'] * (enamel - 16))).astype(np.uint8)
        n, lab, stats, _ = cv2.connectedComponentsWithStats(dark, connectivity=4)
        big = [j for j in range(1, n) if stats[j, cv2.CC_STAT_AREA] > PATCH['glyph_area']]
        glyph = np.isin(lab, big).astype(np.uint8)
        to_glyph = cv2.distanceTransform(1 - glyph, cv2.DIST_L2, cv2.DIST_MASK_PRECISE)
        self.to_speck = cv2.distanceTransform(1 - (dark & (1 - glyph)), cv2.DIST_L2, cv2.DIST_MASK_PRECISE).astype(np.float32)
        to_dark = cv2.distanceTransform(1 - dark, cv2.DIST_L2, cv2.DIST_MASK_PRECISE)
        # The generated glyph's edge, to a fifth of a pixel: where its darkness crosses half way from enamel to ink.
        plain = ((r < 0.95) & (to_dark > PATCH['reach'] + PATCH['margin'])).astype(np.float64)
        low = spread(plain, L, PATCH['fill_sigma'], 3)
        inside = cv2.distanceTransform(glyph, cv2.DIST_L2, cv2.DIST_MASK_PRECISE)
        core = (inside >= PATCH['core']).astype(np.float64)
        ink = spread(core, L, PATCH['ink_sigma'], fallback=float(np.median(L[core > 0])))
        darkness = (low - L) / np.maximum(low - ink, 1)
        fine = cv2.resize(darkness, (bw * k, bh * k), interpolation=cv2.INTER_CUBIC)
        near = cv2.resize((to_glyph <= 2).astype(np.uint8), (bw * k, bh * k), interpolation=cv2.INTER_NEAREST)
        self.glyph_fine = (fine > 0.5) & (near > 0)
        self.enamel = float(enamel)
        self.icon = icon_shape()

    def frame(self, m):
        """The circle in one frame: its pixels, each one's place on the circle and its distance to both glyphs."""
        k = PATCH['supersample']
        box = box_for(m)
        bx, by, bw, bh = box
        inv = np.linalg.inv(m)
        ys, xs = np.mgrid[by:by + bh, bx:bx + bw].astype(np.float64)
        xr, yr = apply(inv, xs, ys)
        u, v = unit(xr, yr)
        r = np.hypot(u, v)
        # Five samples a pixel each way, for the two glyphs' shapes.
        sub = (np.arange(bw * k) + 0.5) / k - 0.5 + bx, (np.arange(bh * k) + 0.5) / k - 0.5 + by
        sx, sy = np.meshgrid(*sub)
        sxr, syr = apply(inv, sx, sy)
        gx, gy, gw, gh = self.box
        kx, ky = np.rint((sxr - gx + 0.5) * k - 0.5).astype(np.int64), np.rint((syr - gy + 0.5) * k - 0.5).astype(np.int64)
        ok = (kx >= 0) & (ky >= 0) & (kx < gw * k) & (ky < gh * k)
        old = np.zeros(sx.shape, bool)
        old[ok] = self.glyph_fine[ky[ok], kx[ok]]
        su, sv = unit(sxr, syr)
        turn = np.radians(CANCER['turn'])
        ic, ir, size = 511.5 / 1024, 471.5 / 1024, 2048
        ix = np.floor((ic + ir * (su * np.cos(turn) + sv * np.sin(turn)) / CANCER['scale']) * size).astype(np.int64)
        iy = np.floor((ic + ir * (-su * np.sin(turn) + sv * np.cos(turn)) / CANCER['scale']) * size).astype(np.int64)
        ok = (ix >= 0) & (iy >= 0) & (ix < size) & (iy < size) & (np.hypot(su, sv) < 0.98)
        new = np.zeros(sx.shape, bool)
        new[ok] = self.icon[iy[ok], ix[ok]]
        jac = np.linalg.inv(m)[:2, :2]
        zoom = 1 / np.sqrt(abs(np.linalg.det(jac)))
        dx = np.clip(np.rint(xr - gx).astype(np.int64), 0, gw - 1), np.clip(np.rint(yr - gy).astype(np.int64), 0, gh - 1)
        to_speck = self.to_speck[dx[1], dx[0]] * zoom
        return {'box': box, 'r': r, 'old': signed_distance(old, k), 'new': signed_distance(new, k), 'to_speck': to_speck,
                'zoom': zoom}


def pool(a, how):
    """2 x 2 blocks of a luma-sized array, for the chroma: any, all or the mean."""
    h, w = a.shape
    blocks = a.reshape(h // 2, 2, w // 2, 2)
    return blocks.max(axis=(1, 3)) if how == 'any' else blocks.min(axis=(1, 3)) if how == 'all' else blocks.mean(axis=(1, 3))


def harmonic(values, known, domain, init):
    """Fills the domain from the known pixels round it with the smoothest surface that meets them (Laplace's equation,
    by red-black over-relaxation from init); pixels in neither are walls."""
    F = np.where(known, values, init).astype(np.float64)
    part = known | domain
    live = domain & ~known
    h, w = F.shape
    edge = np.pad(part, 1).astype(np.float64)
    count = np.maximum(edge[:-2, 1:-1] + edge[2:, 1:-1] + edge[1:-1, :-2] + edge[1:-1, 2:], 1)
    yy, xx = np.mgrid[0:h, 0:w]
    colours = [live & ((yy + xx) % 2 == c) for c in (0, 1)]
    for _ in range(PATCH['harmonic_iterations']):
        for c in colours:
            G = np.pad(F * part, 1)
            mean = (G[:-2, 1:-1] + G[2:, 1:-1] + G[1:-1, :-2] + G[1:-1, 2:]) / count
            F[c] += PATCH['harmonic_omega'] * (mean[c] - F[c])
    return F


def regions(f):
    """The parts of the circle, from each pixel's place on it and its distance (in luma pixels) to the generated glyph."""
    r, old, far = f['r'], f['old'], f['to_speck'] > PATCH['reach'] + PATCH['margin']
    known = (r < 0.95) & (old > PATCH['ring'] + PATCH['margin']) & far
    return {
        'hole': (old <= PATCH['reach']) & (r < 0.95),   # the generated glyph and its edge: replaced
        'zone': (old <= PATCH['ring']) & (r < 0.95),    # and round it: its light and halo replaced, its grain kept
        'known': known,                                 # the enamel the light is carried in from
        'domain': (r < 0.95) & ~known,
        'source': (r < 0.85) & (old > PATCH['reach'] + PATCH['margin']) & far,  # where grain is taken from
        'core': old <= -PATCH['core'],                  # where the generated glyph's ink is read
        'old': old,
    }


def enamel(plane, reg, profile, step):
    """One plane round the circle: the enamel's light without the generated glyph (carried in from the enamel round
    it), the glyph's ink, and, given the glyph's edge profile, the grain and the plane with the glyph taken out."""
    P = plane.astype(np.float64)
    known = reg['known'].astype(np.float64)
    smooth = spread(known, P, PATCH['fill_sigma'] * step, 3)
    low = harmonic(smooth, reg['known'], reg['domain'], smooth)
    core = reg['core']
    ink = spread(core.astype(np.float64), P, PATCH['ink_sigma'] * step,
                 fallback=float(np.median(P[core])) if core.any() else float(P.mean()))
    if profile is None:
        return P, low, ink
    # The grain: what the plane holds beyond the enamel's light and the generated glyph (its ink, edge and halo); under
    # the glyph itself, taken from that grain a step away in twelve directions and mixed so it keeps its strength.
    grain = P - (ink + (low - ink) * (1 - darkness_at(profile, reg['old'])))
    h, w = P.shape
    acc, weight = np.zeros_like(P), np.zeros_like(P)
    g = int(round(PATCH['grain_step'] * step))
    for ox, oy in [(1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, -1), (1, -1), (-1, 1), (2, 0), (-2, 0), (0, 2), (0, -2)]:
        ox, oy = ox * g, oy * g
        src, moved = np.zeros_like(P), np.zeros_like(P)
        ys, yd = slice(max(oy, 0), h + min(oy, 0)), slice(max(-oy, 0), h + min(-oy, 0))
        xs, xd = slice(max(ox, 0), w + min(ox, 0)), slice(max(-ox, 0), w + min(-ox, 0))
        src[yd, xd] = reg['source'][ys, xs]
        moved[yd, xd] = grain[ys, xs]
        s = gauss(src, PATCH['grain_blur'] * step)
        s[s < 0.05] = 0
        acc += s * moved
        weight += s * s
    grain = np.where(reg['hole'], np.where(weight > 0, acc / np.sqrt(np.maximum(weight, 1e-12)), 0), grain)
    return P, np.where(reg['zone'], low + grain, P), ink, grain


def bins():
    return np.arange(PATCH['profile_from'], PATCH['ring'] + PATCH['profile_bin'], PATCH['profile_bin'])


def measure(frames, geometry, hs):
    """The generated glyph's edge in each frame: from ink (0) to the enamel's light (1), by distance from its edge."""
    edges = bins()
    profiles = []
    for i, m in enumerate(hs):
        f = geometry.frame(m)
        bx, by, bw, bh = f['box']
        y, _, _ = frames.planes(i)
        reg = regions(f)
        P, low, ink = enamel(y[by:by + bh, bx:bx + bw], reg, None, 1)
        e = (P - ink) / np.maximum(low - ink, 1)
        use = (f['r'] < 0.85) & (low - ink > 15) & (f['to_speck'] > PATCH['reach'] + PATCH['margin'])
        prof = np.full(len(edges), np.nan)
        for j, lo in enumerate(edges):
            sel = use & (f['old'] >= lo) & (f['old'] < lo + PATCH['profile_bin'])
            if sel.sum() >= 12:
                prof[j] = np.median(e[sel])
        ok = ~np.isnan(prof)
        profiles.append(np.interp(edges, edges[ok], prof[ok]))
    profiles = np.array(profiles)
    # Smoothed over neighbouring frames, so frame to frame noise in the measure does not become flicker.
    kernel = np.exp(-0.5 * (np.arange(-3, 4) / PATCH['profile_frames']) ** 2)
    kernel /= kernel.sum()
    padded = np.concatenate([profiles[:1].repeat(3, 0), profiles, profiles[-1:].repeat(3, 0)])
    return profiles, np.array([np.tensordot(kernel, padded[i:i + 7], axes=1) for i in range(len(profiles))])


def darkness_at(profile, d):
    """How much of the ink shows at a distance d (luma pixels) from a glyph's edge, from one frame's profile: 1 for
    ink, 0 for the enamel's light, below 0 in the light halo; 0 from the ring outwards."""
    centres = bins() + PATCH['profile_bin'] / 2
    e = np.interp(d, centres, profile, left=profile[0], right=1.0)
    blend = np.clip(d - (PATCH['ring'] - 1), 0, 1)
    return 1 - (e * (1 - blend) + blend)


def patch(frames, out, geometry, hs, profiles):
    stats = []
    for i, m in enumerate(hs):
        f = geometry.frame(m)
        bx, by, bw, bh = f['box']
        planes, outs = frames.planes(i), out.planes(i)
        alpha = darkness_at(profiles[i], f['new'])
        alpha[f['r'] >= 0.95] = 0
        reg = regions(f)
        change = reg['zone'] | (np.abs(alpha) > 1e-3)
        # The chroma's fields, at half size: distances stay in luma pixels.
        half = {'r': pool(f['r'], 'mean'), 'old': pool(f['old'], 'mean'), 'to_speck': pool(f['to_speck'], 'mean')}
        cases = [(0, 1, reg, alpha, change, (by, bx, bh, bw)),
                 (1, 0.5, regions(half), pool(alpha, 'mean'), pool(change, 'any'), (by // 2, bx // 2, bh // 2, bw // 2)),
                 (2, 0.5, regions(half), pool(alpha, 'mean'), pool(change, 'any'), (by // 2, bx // 2, bh // 2, bw // 2))]
        for plane, step, rg, a, ch, (top, left, hh, ww) in cases:
            P, base, ink, grain = enamel(planes[plane][top:top + hh, left:left + ww], rg, profiles[i], step)
            res = base * (1 - a) + (ink + grain) * a
            region = outs[plane][top:top + hh, left:left + ww]
            region[ch] = np.clip(np.rint(res), 0, 255).astype(np.uint8)[ch]
        stats.append({'frame': i, 'changed': int(change.sum()), 'zoom': round(float(f['zoom']), 4),
                      'farthest': round(float(f['r'][change].max()), 4) if change.any() else 0})
    return stats


def verify(original, patched, decoded, hs):
    """Every sample outside the circle as the approved clip's, and the encoded result as the patched frames."""
    rows = []
    for i, m in enumerate(hs):
        a, b, c = original.planes(i), patched.planes(i), decoded.planes(i)
        if any(not np.array_equal(pb, pc) for pb, pc in zip(b, c)):
            raise SystemExit(f'build-hero-clip-cancer: frame {i} does not decode as written')
        ys, xs = np.nonzero(a[0] != b[0])
        cys, cxs = np.nonzero((a[1] != b[1]) | (a[2] != b[2]))
        inv = np.linalg.inv(m)
        far = 0.0
        for px, py in ((xs, ys), (cxs * 2 + 0.5, cys * 2 + 0.5)):
            if len(px):
                xr, yr = apply(inv, px.astype(np.float64), py.astype(np.float64))
                far = max(far, float(np.hypot(*unit(xr, yr)).max()))
        if far >= 1.0:
            raise SystemExit(f'build-hero-clip-cancer: frame {i} changes a pixel outside the Cancer circle ({far:.3f})')
        diff = int(np.abs(a[0].astype(np.int16) - b[0]).max())
        rows.append({'frame': i, 'luma_changed': int(len(xs)), 'chroma_changed': int(len(cxs)), 'largest_change': diff,
                     'farthest_change': round(far, 4)})
    return rows


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--source', required=True)
    parser.add_argument('--out', required=True)
    parser.add_argument('--report')
    parser.add_argument('--work')
    args = parser.parse_args()
    info = probe(args.source)
    want = {'width': CLIP['width'], 'height': CLIP['height'], 'pix_fmt': 'yuv420p', 'fps': f"{CLIP['fps']}/1", 'frames': CLIP['frames']}
    if info != want:
        raise SystemExit(f'build-hero-clip-cancer: expected the approved clip {want}, got {info}')
    work = args.work or tempfile.mkdtemp(prefix='hero-clip-')
    os.makedirs(work, exist_ok=True)
    raw, out_raw, back_raw = (os.path.join(work, name) for name in ('source.yuv', 'patched.yuv', 'decoded.yuv'))
    sh(['ffmpeg', '-v', 'error', '-y', '-i', args.source, '-f', 'rawvideo', '-pix_fmt', 'yuv420p', raw])
    sh(['cp', raw, out_raw])
    frames, out = Frames(raw), Frames(out_raw, 'r+')
    hs, ccs = track(frames)
    geometry = Geometry(frames)
    band = hs
    hs = follow(frames, geometry, hs)
    residual = offsets(frames, geometry, hs)
    measured, profiles = measure(frames, geometry, hs)
    stats = patch(frames, out, geometry, hs, profiles)
    out.data.flush()
    sh(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'yuv420p', '-s', f"{CLIP['width']}x{CLIP['height']}",
        '-r', str(CLIP['fps']), '-i', out_raw, '-c:v', 'libx264', '-preset', 'medium', '-qp', '0', '-pix_fmt', 'yuv420p',
        '-an', '-map_metadata', '-1', '-fflags', '+bitexact', args.out])
    sh(['ffmpeg', '-v', 'error', '-y', '-i', args.out, '-f', 'rawvideo', '-pix_fmt', 'yuv420p', back_raw])
    rows = verify(frames, out, Frames(back_raw), hs)
    if args.report:
        with open(args.report, 'w') as fh:
            json.dump({'tracking_cc': [round(c, 5) for c in ccs], 'homographies': [h.tolist() for h in hs],
                       'band_homographies': [h.tolist() for h in band], 'glyph_residual': residual.round(4).tolist(),
                       'profiles_measured': measured.round(4).tolist(), 'profiles': profiles.round(4).tolist(),
                       'patch': stats, 'check': rows}, fh)
    if not args.work:
        subprocess.run(['rm', '-rf', work], check=True)
    print(f"build-hero-clip-cancer: {len(rows)} frames, the Cancer glyph laid level in each, "
          f"{max(r['luma_changed'] for r in rows)} pixels changed at most, none outside the circle; {args.out} "
          f"{os.path.getsize(args.out)} bytes")


if __name__ == '__main__':
    main()
