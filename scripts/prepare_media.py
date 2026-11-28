"""Builds every web-ready media file for the Obsidian Detail site.

Sources (never edited):
  media/concept/  ChatGPT stills, exactly as they came out
  media/flow/     Google Flow clips, exactly as downloaded (none are used by the site at present)

Output (rebuilt from scratch each run, never edit by hand):
  public/media/hero/wide/      the opening for landscape screens: the clean car and the dirty car
  public/media/hero/tall/      the same for portrait screens (phones)
  public/media/hero/plan.json  where the car sits in each still
  public/media/proof/          before-and-after pairs for the sliders
  public/media/stills/         the sunrise behind the closing line

Needs Python with numpy, Pillow, scipy and scikit-image.
Run with:  npm run media
To look at the dirty cars without publishing anything:  python scripts/prepare_media.py --preview <folder>

How the dirty car is made
-------------------------
The dirty still is ChatGPT's edit of the clean one, so the two nearly match. To make the wash
seamless and the dirt believable:

1. Line up: an edit that came back a pixel short is stretched to size, then shifted (by a fraction
   of a pixel) to sit exactly on the clean still.
2. Only the car changes: the car is found by where the edit changed the picture, and everything
   else (walls, door, floor) is taken from the clean still, so the two match outside the car.
3. Softer dirt: ChatGPT draws dirt as a net of thin cracked veins. Those thin lines are melted
   into a smooth film of dust, while the car's real edges (outline, plate, lights, wheels) are
   kept sharp by checking them against the clean still.
4. Heavier low down: real road grime builds up on the lower bumper, sills and lower doors, and is
   sprayed up behind the front wheel. That is painted on below a measured line, with a speckled
   texture, keeping the number plate, the lights and the wheels clear.

The positions in MEASURED were taken from the clean stills at their full size. If a still is
replaced, measure its positions again.
"""

import json
import shutil
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage
from skimage.registration import phase_cross_correlation

ROOT = Path(__file__).resolve().parent.parent
CONCEPT = ROOT / "media" / "concept"
OUT = ROOT / "public" / "media"

WEBP_QUALITY = 86

# How strongly the vein pattern is melted (median filter size, and how much of it is used).
MELT_SIZE = 7
MELT_AMOUNT = 0.85

# Heavier grime low down: how far below the grime line it reaches full strength, and how strong.
GRIME_RAMP = 56
GRIME_STRENGTH = 0.95
GRIME_DARK = (66, 59, 50)  # dried road spray, in shadow
GRIME_LIGHT = (118, 106, 90)  # dried road spray, catching light

# The two framings of the opening. Positions are in pixels of the clean still at full size.
SHOTS = {
    "wide": {
        "clean": "01-clean-wide.png",
        "dirty": "02-dirty-wide-v2.png",
        "measured": {
            # The car sits inside this box (left, top, right, bottom); nothing outside it is the car.
            "car_box": (190, 270, 1320, 790),
            # Heavy grime starts below this line, left to right along the car.
            "grime_line": [(196, 652), (550, 660), (800, 655), (900, 640), (1030, 598), (1210, 584), (1310, 556)],
            # Below this line is the floor: no grime there, even if the edit changed the reflection.
            "ground_line": [(196, 728), (898, 724), (904, 764), (1030, 764), (1036, 688), (1158, 674), (1164, 706), (1310, 706)],
            # Extra road spray thrown up behind the front wheel: centre and radii.
            "spray": ((1086, 636), (84, 58)),
            # Kept clear of painted grime: the number plate, and the two wheels (centre and radii).
            "plate": (352, 590, 552, 648),
            "front_wheel": ((958, 630), (64, 132)),
            "rear_wheel": ((1236, 588), (70, 106)),
        },
    },
    "tall": {
        "clean": "01p-clean-tall.png",
        "dirty": "02p-dirty-tall.png",
        "measured": {
            "car_box": (105, 650, 920, 1015),
            "grime_line": [(115, 932), (360, 936), (600, 930), (622, 905), (712, 880), (850, 868), (910, 850)],
            "ground_line": [(115, 990), (610, 988), (616, 1008), (712, 1008), (716, 962), (815, 953), (820, 962), (910, 962)],
            "spray": ((760, 915), (50, 40)),
            "plate": (218, 884, 362, 930),
            "front_wheel": ((664, 912), (48, 94)),
            "rear_wheel": ((865, 885), (50, 82)),
        },
    },
}

# Stills the rest of the page uses: the bonnet before and after correction for a slider, and the
# sunrise behind the closing line. (The portrait versions, 03p to 05p, aren't used at present.)
POLISHED = "03-bonnet-clean.png"
SWIRLS = "04-bonnet-swirls.png"
MORNING = "05-morning-wide.png"

# ChatGPT's swirls are faithful but faint. The difference between the swirled and polished bonnet
# is strengthened by this much, so the slider shows it clearly.
SWIRL_BOOST = 1.7

# The sunrise still came back without its front number plate. It lines up exactly with the clean
# still, so the plate is copied across from there, warmed slightly to sit in the morning light.
MORNING_PLATE_WARMTH = (1.04, 1.0, 0.92)

# Before-and-after sliders: (before still, after still, crop box in full-size pixels, output width).
PROOF = {
    "exterior": ("dirty", "clean", (200, 120, 1300, 945), 1100),
    "paint": ("swirls", "polished", (318, 290, 1218, 965), 900),
    "front": ("dirty", "clean", (200, 420, 880, 930), 680),
    "wheels": ("dirty", "clean", (820, 430, 1310, 797), 490),
}


def load(path, size=None):
    img = Image.open(path).convert("RGB")
    if size and img.size != size:
        print(f"  {path.name} is {img.size[0]}x{img.size[1]}, stretched to {size[0]}x{size[1]}")
        img = img.resize(size, Image.LANCZOS)
    return np.asarray(img, dtype=np.float32)


def smoothstep(edge0, edge1, x):
    t = np.clip((x - edge0) / (edge1 - edge0), 0, 1)
    return t * t * (3 - 2 * t)


def line_at(points, xs):
    """The y of a measured left-to-right line at each x."""
    px, py = zip(*points)
    return np.interp(xs, px, py)


def ellipse_mask(shape, centre, radii, feather=6):
    h, w = shape
    (cx, cy), (rx, ry) = centre, radii
    yy, xx = np.mgrid[0:h, 0:w]
    d = np.sqrt(((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2)
    return 1 - smoothstep(1 - feather / max(rx, ry), 1, d)


def align(reference, moving, label):
    shift, _, _ = phase_cross_correlation(reference.mean(axis=2), moving.mean(axis=2), upsample_factor=20)
    print(f"  {label} shifted by {shift[0]:+.2f}, {shift[1]:+.2f} px to line up")
    if np.abs(shift).max() < 0.05:
        return moving
    return np.stack([ndimage.shift(moving[..., c], shift, order=1, mode="nearest") for c in range(3)], axis=2)


def find_car(clean, dirty, box):
    """A soft mask of the car: the largest area the edit changed inside the car's box, with its
    holes filled. The box stops the mask spreading to lights or rain the edit happened to redraw."""
    change = ndimage.gaussian_filter(np.abs(clean - dirty).mean(axis=2), 4)
    inside = np.zeros(change.shape, dtype=bool)
    x0, y0, x1, y1 = box
    inside[y0:y1, x0:x1] = True
    solid = ndimage.binary_closing((change > 9) & inside, iterations=6)
    labels, count = ndimage.label(solid)
    if count == 0:
        raise SystemExit("Couldn't find the car: the two stills are identical.")
    sizes = ndimage.sum(solid, labels, range(1, count + 1))
    car = ndimage.binary_fill_holes(labels == (int(np.argmax(sizes)) + 1))
    car = ndimage.binary_dilation(car, iterations=3)
    return ndimage.gaussian_filter(car.astype(np.float32), 2.5)


def edges_of(rgb):
    """Strength of the real edges in a picture, 0 to 1, slightly widened."""
    grey = Image.fromarray(rgb.astype(np.uint8)).convert("L")
    edge = grey.filter(ImageFilter.FIND_EDGES).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(2))
    return np.clip(np.asarray(edge, dtype=np.float32) / 255 * 4, 0, 1)


def melt_veins(clean, dirty, car):
    melted = np.asarray(Image.fromarray(dirty.astype(np.uint8)).filter(ImageFilter.MedianFilter(MELT_SIZE)), dtype=np.float32)
    weight = (car * (1 - edges_of(clean)) * MELT_AMOUNT)[..., None]
    return dirty * (1 - weight) + melted * weight


def grime_texture(shape, seed=7):
    """Dried road spray as a 0-1 coverage: a thin film, clumps, crisp splatter dots and short
    downward drips. Also returns a 0-1 tone for varying the colour."""
    rng = np.random.default_rng(seed)
    h, w = shape

    def field(sigma):
        f = ndimage.gaussian_filter(rng.standard_normal((h, w)).astype(np.float32), sigma)
        return (f - f.mean()) / (f.std() + 1e-6)

    film = 0.32 + 0.12 * field(8)
    clumps = smoothstep(0.2, 1.3, field(1.8))
    dots = smoothstep(1.3, 2.1, field(0.7))
    drips = smoothstep(0.6, 1.8, field((9, 1.1)))
    coverage = film + 0.42 * clumps + 0.55 * dots + 0.3 * drips
    return np.clip(coverage, 0, 1), np.clip(0.5 + 0.3 * field(5), 0, 1)


def add_low_grime(dirty, car, m):
    h, w = car.shape
    xs = np.arange(w)
    yy = np.arange(h)[:, None]
    top = line_at(m["grime_line"], xs)[None, :]
    ground = line_at(m["ground_line"], xs)[None, :]

    zone = smoothstep(top, top + GRIME_RAMP, yy)
    zone = zone * (1 - smoothstep(ground - 4, ground + 2, yy))
    (sx, sy), (srx, sry) = m["spray"]
    zone = np.maximum(zone, 0.8 * ellipse_mask((h, w), (sx, sy), (srx, sry), feather=40))

    keep_clear = np.zeros((h, w), dtype=np.float32)
    x0, y0, x1, y1 = m["plate"]
    keep_clear[y0:y1, x0:x1] = 1
    keep_clear = ndimage.gaussian_filter(keep_clear, 3)
    for wheel in ("front_wheel", "rear_wheel"):
        keep_clear = np.maximum(keep_clear, ellipse_mask((h, w), *m[wheel], feather=10))

    # Lights stay bright: no grime where the dirty still is already near white.
    lum = dirty.mean(axis=2)
    lights = smoothstep(165, 225, lum)

    coverage, tone = grime_texture((h, w))
    alpha = zone * car * (1 - keep_clear) * (1 - lights) * GRIME_STRENGTH * coverage
    alpha = np.clip(alpha, 0, 0.92)[..., None]
    dark, light = np.array(GRIME_DARK, np.float32), np.array(GRIME_LIGHT, np.float32)
    colour = dark * (1 - tone[..., None]) + light * tone[..., None]
    # Grime sits on the paint, so it keeps a little of the shading underneath it.
    shade = (0.75 + 0.25 * (lum / 255))[..., None]
    return dirty * (1 - alpha) + colour * shade * alpha


def make_dirty(clean, dirty, measured):
    dirty = align(clean, dirty, "dirty car")
    car = find_car(clean, dirty, measured["car_box"])
    dirty = melt_veins(clean, dirty, car)
    dirty = add_low_grime(dirty, car, measured)
    result = clean * (1 - car[..., None]) + dirty * car[..., None]
    return np.clip(result, 0, 255), car


def patch_plate(morning, clean, plate):
    """Copies the number plate from the clean still into the morning one, with soft edges."""
    x0, y0, x1, y1 = plate
    mask = np.zeros(morning.shape[:2], dtype=np.float32)
    mask[y0 - 2 : y1 + 2, x0 - 2 : x1 + 2] = 1
    mask = ndimage.gaussian_filter(mask, 1.6)[..., None]
    warm = clean * np.array(MORNING_PLATE_WARMTH, np.float32)
    return np.clip(morning * (1 - mask) + warm * mask, 0, 255)


def car_box(car):
    ys, xs = np.nonzero(car > 0.5)
    h, w = car.shape
    return {
        "left": round(xs.min() / w, 4),
        "top": round(ys.min() / h, 4),
        "right": round(xs.max() / w, 4),
        "bottom": round(ys.max() / h, 4),
    }


def save_webp(rgb, path, width=None, quality=WEBP_QUALITY):
    img = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8))
    if width and img.width != width:
        img = img.resize((width, round(img.height * width / img.width)), Image.LANCZOS)
    img.save(path, "WEBP", quality=quality, method=6)


def build_shot(name, shot):
    print(f"The {name} opening")
    clean = load(CONCEPT / shot["clean"])
    size = (clean.shape[1], clean.shape[0])
    dirty, car = make_dirty(clean, load(CONCEPT / shot["dirty"], size), shot["measured"])
    box = car_box(car)
    plan = {
        "car": box,
        # Where to keep the picture centred when the screen crops it: the middle of the car.
        "focus": {"x": round((box["left"] + box["right"]) / 2, 4), "y": round((box["top"] + box["bottom"]) / 2, 4)},
    }
    return {"clean": clean, "dirty": dirty}, car, plan


def build_extras(wide):
    """The bonnet before and after correction, and the sunrise, all at the landscape size."""
    print("The rest of the page")
    polished = load(CONCEPT / POLISHED)
    swirls = align(polished, load(CONCEPT / SWIRLS, (polished.shape[1], polished.shape[0])), "swirls")
    swirls = np.clip(polished + (swirls - polished) * SWIRL_BOOST, 0, 255)
    clean = wide["clean"]
    morning = load(CONCEPT / MORNING, (clean.shape[1], clean.shape[0]))
    morning = patch_plate(morning, clean, SHOTS["wide"]["measured"]["plate"])
    return {**wide, "polished": polished, "swirls": swirls, "morning": morning}


def build_proof(folder, stills):
    for name, (before, after, box, width) in PROOF.items():
        for side, key in (("before", before), ("after", after)):
            crop = stills[key][box[1] : box[3], box[0] : box[2]]
            save_webp(crop, folder / f"{name}-{side}.webp", width)
    print(f"  proof: {', '.join(PROOF)}")


def preview(folder):
    folder.mkdir(parents=True, exist_ok=True)
    for name, shot in SHOTS.items():
        stills, car, _ = build_shot(name, shot)
        Image.fromarray(stills["dirty"].astype(np.uint8)).save(folder / f"{name}-dirty.png")
        Image.fromarray((car * 255).astype(np.uint8)).save(folder / f"{name}-car-mask.png")
        over = Image.fromarray(stills["dirty"].astype(np.uint8))
        d = ImageDraw.Draw(over)
        for line, colour in (("grime_line", (255, 200, 0)), ("ground_line", (0, 200, 255))):
            d.line([tuple(p) for p in shot["measured"][line]], fill=colour, width=2)
        over.save(folder / f"{name}-measured-lines.png")
    print(f"Preview written to {folder}")


def main():
    args = sys.argv[1:]
    if args and args[0] == "--preview":
        preview(Path(args[1]) if len(args) > 1 else ROOT / "preview")
        return

    hero = OUT / "hero"
    proof = OUT / "proof"
    stills_out = OUT / "stills"
    for folder in (hero, proof, stills_out):
        if folder.exists():
            shutil.rmtree(folder)
        folder.mkdir(parents=True)

    plan = {}
    built = {}
    for name, shot in SHOTS.items():
        built[name], _, plan[name] = build_shot(name, shot)
        (hero / name).mkdir()
        for key, rgb in built[name].items():
            save_webp(rgb, hero / name / f"{key}.webp")
    (hero / "plan.json").write_text(json.dumps(plan, indent=2))

    extras = build_extras(built["wide"])
    build_proof(proof, extras)
    save_webp(extras["morning"], stills_out / "morning.webp")
    total = sum(p.stat().st_size for p in OUT.rglob("*") if p.is_file())
    print(f"Done: {total / 1e6:.1f} MB in public/media")


if __name__ == "__main__":
    main()
