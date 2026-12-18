#!/usr/bin/env python3
"""
Finds where each Arknights portrait (180x360 close-up) sits inside the full skin
illustration (skin/<id>b.png, which has the decorative background), so the card can
show the same close-up *with* the background.

    pip install opencv-python numpy
    python3 scripts/locate-ak-crops.py --resource /path/to/ArknightsGameResource

Writes scripts/data/arknights-crops.json: { "<portraitId>": [x, y, w, h, score] } in
pixels of the skin illustration. Existing entries are kept; use --force to redo all.
Only portraits that are missing from the file are searched.
"""
import argparse, json, os, sys
from multiprocessing import Pool

import cv2
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "data", "arknights-crops.json")


def load(path):
    im = cv2.imread(path, cv2.IMREAD_UNCHANGED)
    if im is None:
        return None
    if im.shape[2] == 3:
        im = np.dstack([im, np.full(im.shape[:2], 255, np.uint8)])
    return im


def gray_on_black(im):
    rgb = im[:, :, :3].astype(np.float32) * (im[:, :, 3:4] / 255.0)
    return cv2.cvtColor(rgb.astype(np.uint8), cv2.COLOR_BGR2GRAY)


def match(bg, p, s, mask_min=400, roi=None):
    w, h = int(round(180 * s)), int(round(360 * s))
    if w < 24 or w >= bg.shape[1] or h >= bg.shape[0]:
        return None
    t = cv2.resize(p, (w, h), interpolation=cv2.INTER_AREA)
    mask = (t[:, :, 3] > 240).astype(np.uint8)
    if mask.sum() < mask_min:
        return None
    tt = gray_on_black(t)
    x0 = y0 = 0
    hay = bg
    if roi:
        rx, ry, rw, rh = roi
        x0, y0 = max(0, rx), max(0, ry)
        hay = bg[y0:min(bg.shape[0], ry + rh), x0:min(bg.shape[1], rx + rw)]
        if hay.shape[0] <= h or hay.shape[1] <= w:
            return None
    r = cv2.matchTemplate(hay, tt, cv2.TM_SQDIFF, mask=mask * 255)
    mn, _, loc, _ = cv2.minMaxLoc(r)
    return mn / mask.sum(), (loc[0] + x0, loc[1] + y0)


def locate(job):
    pid, portrait, skin = job
    p, b = load(portrait), load(skin)
    if p is None or b is None:
        return pid, None
    bh, bw = b.shape[:2]
    # coarse: whole picture, geometric scale steps
    f = min(1.0, 700 / bw)
    coarse = gray_on_black(cv2.resize(b, (int(bw * f), int(bh * f)), interpolation=cv2.INTER_AREA))
    best = None
    for s in np.geomspace(0.06, 0.9, 30):
        r = match(coarse, p, s)
        if r and (best is None or r[0] < best[0]):
            best = (r[0], s, r[1])
    if best is None:
        return pid, None
    _, s, (cx, cy) = best
    # fine: full resolution (capped), window around the coarse hit, finer scales
    g = min(1.0, 1600 / bw)
    fine = gray_on_black(cv2.resize(b, (int(bw * g), int(bh * g)), interpolation=cv2.INTER_AREA))
    k = g / f
    s2 = s * k
    cw, ch = 180 * s2, 360 * s2
    roi = (int(cx * k - cw * 0.5), int(cy * k - ch * 0.5), int(cw * 2), int(ch * 2))
    best2 = None
    for sf in np.linspace(s2 * 0.88, s2 * 1.12, 25):
        r = match(fine, p, sf, roi=roi)
        if r and (best2 is None or r[0] < best2[0]):
            best2 = (r[0], sf, r[1])
    if best2 is None:
        return pid, None
    score, sf, (x, y) = best2
    return pid, [round(x / g, 1), round(y / g, 1), round(180 * sf / g, 1), round(360 * sf / g, 1), round(float(score), 1)]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--resource", required=True, help="folder with skin/ and portrait/")
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--only", help="comma separated portrait ids (testing)")
    ap.add_argument("--jobs", type=int, default=os.cpu_count() or 2)
    args = ap.parse_args()

    crops = {}
    if os.path.exists(OUT) and not args.force:
        crops = json.load(open(OUT))
    todo = []
    for fname in sorted(os.listdir(os.path.join(args.resource, "portrait"))):
        if not fname.endswith(".png"):
            continue
        pid = fname[:-4]
        skin = os.path.join(args.resource, "skin", pid + "b.png")
        if args.only and pid not in args.only.split(","):
            continue
        if pid in crops or not os.path.exists(skin):
            continue
        todo.append((pid, os.path.join(args.resource, "portrait", fname), skin))
    print(f"{len(todo)} to locate", flush=True)

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    done = 0
    with Pool(args.jobs) as pool:
        for pid, box in pool.imap_unordered(locate, todo, chunksize=4):
            done += 1
            if box:
                crops[pid] = box
            if done % 50 == 0 or done == len(todo):
                json.dump(crops, open(OUT, "w"), indent=0, sort_keys=True)
                print(f"{done}/{len(todo)}", flush=True)
    json.dump(crops, open(OUT, "w"), indent=0, sort_keys=True)


if __name__ == "__main__":
    main()
