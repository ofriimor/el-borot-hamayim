"""Split the logo raster into animation layers (bag, mat, bottle) that recombine
pixel-for-pixel into the original. Shared outlines are split down the middle.

  python3 scripts/brand-layers.py   ->  public/brand/layer-{bag,mat,bottle}.png
"""
import cv2
import numpy as np
from scipy import ndimage

SRC = "docs/brand/logo-original.png"
CROP = (223, 217, 824)  # x, y, size — same framing as pack-*.png
OUT = 640

img = cv2.imread(SRC)[:, :, ::-1].astype(np.int16)
h, w, _ = img.shape
r, g, b = img[..., 0], img[..., 1], img[..., 2]

# background = the sky tile + white page, flood filled from the corners and enclosed sky pockets
sky = (b > 200) & (g > 195) & (r < 215) & (b - r > 25)
white = (r > 235) & (g > 235) & (b > 235)
bg = sky | white
lab, _ = ndimage.label(bg)
bg_full = np.isin(lab, np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) & bg
# enclosed sky (e.g. between strap and body) also counts as background
bg_full |= sky
fg = ~bg_full

navy = fg & (img.max(axis=2) < 95)
colour = fg & ~navy
clab, n = ndimage.label(colour)
objs = ndimage.find_objects(clab)

MAT, BOTTLE, BAG = 1, 2, 3
cls = np.zeros(n + 1, np.uint8)
for i, sl in enumerate(objs, start=1):
    ys, xs = sl
    cy, cx = (ys.start + ys.stop) / 2, (xs.start + xs.stop) / 2
    region = clab[sl] == i
    mean = img[sl][region].mean(axis=0)
    is_red = mean[0] > 180 and mean[1] < 120
    if cy <= 420 and not is_red:
        cls[i] = MAT
    elif 715 <= cx <= 875 and 525 <= ys.start and ys.stop <= 742 and not is_red:
        cls[i] = BOTTLE
    else:
        cls[i] = BAG

label = cls[clab]
label[~colour] = 0
# every outline pixel belongs to its nearest coloured region -> shared lines split in half
_, (iy, ix) = ndimage.distance_transform_edt(label == 0, return_indices=True)
near = label[iy, ix]
layer = np.where(fg, near, 0)
# an outline only belongs to the bottle/mat if it hugs it (half an outline width); stray lines stay on the bag
def hull(mask):
    pts = cv2.findNonZero(mask.astype(np.uint8))
    out = np.zeros(mask.shape, np.uint8)
    cv2.fillConvexPoly(out, cv2.convexHull(pts), 1)
    return out.astype(bool)


for part, reach in ((BOTTLE, 24), (MAT, 30)):
    body = label == part
    d = ndimage.distance_transform_edt(~body)
    near_hull = ndimage.distance_transform_edt(~hull(body)) <= reach * 0.55
    layer[(layer == part) & ~((d <= reach) & near_hull)] = BAG
    # drop thin strands of a neighbour's outline (e.g. the shoulder strap behind the bottle)
    keep = cv2.morphologyEx((layer == part).astype(np.uint8), cv2.MORPH_OPEN,
                            cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (19, 19))).astype(bool)
    layer[(layer == part) & ~keep & ~body] = BAG

rgb = img.astype(np.uint8)
alpha = np.where(fg, 255, 0).astype(np.uint8)
# soften the cut-out edge a touch
alpha = cv2.GaussianBlur(alpha, (3, 3), 0)

x0, y0, s = CROP


def save(name, mask, fill_hole=None):
    a = np.where(mask, alpha, 0).astype(np.uint8)
    out = rgb.copy()
    if fill_hole is not None:
        # the slot behind the bottle: pocket red, keeping the bag's outline where it meets the sky
        edge = ndimage.distance_transform_edt(fg) < 11
        out[fill_hole] = (190, 62, 68)
        out[fill_hole & edge] = (11, 34, 48)
        a = np.where(fill_hole, 255, a).astype(np.uint8)
    rgba = np.dstack([out, a])[y0:y0 + s, x0:x0 + s]
    rgba = cv2.resize(rgba, (OUT, OUT), interpolation=cv2.INTER_AREA)
    cv2.imwrite(f"public/brand/layer-{name}.png", rgba[:, :, [2, 1, 0, 3]])


# outline tips around the top of the bag that hug the mat, not the bag, travel with the mat
far_from_bag = ndimage.distance_transform_edt(label != BAG) > 14
yy = np.arange(h)[:, None]
layer[(layer == BAG) & ~colour & far_from_bag & (yy < 440)] = MAT

bottle = layer == BOTTLE
# what sits behind the bottle is the bag's side pocket: fill it so the slot isn't empty while the bottle drops in
bottle_hole = bottle
save("bag", (layer == BAG) | bottle_hole, fill_hole=bottle_hole)
save("mat", layer == MAT)
save("bottle", bottle)
print("pixels", {k: int((layer == v).sum()) for k, v in {"mat": MAT, "bottle": BOTTLE, "bag": BAG}.items()})
