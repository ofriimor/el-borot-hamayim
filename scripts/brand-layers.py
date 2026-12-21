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
        # What's behind the bottle: continue each row from the nearer side (bag body from the left,
        # strap/sky from the right), with the bag's outline where body meets sky.
        a = a.copy()
        hy, hx = np.nonzero(fill_hole)
        split = int(np.median(hx)) - 6            # the bag's side edge, hidden behind the bottle
        body = np.median(rgb[(layer == BAG) & colour & (img[..., 0] > 190) & (img[..., 1] < 110)], axis=0)
        for y in np.unique(hy):
            xs_ = np.nonzero(fill_hole[y])[0]
            r = xs_[-1] + 1
            while r < w - 1 and navy[y, r] and r < xs_[-1] + 26:
                r += 1
            for x in xs_:
                if x < split - 8:
                    out[y, x] = body
                    a[y, x] = 255
                elif x <= split + 8:
                    out[y, x] = (11, 34, 48)
                    a[y, x] = 255
                else:
                    a[y, x] = 0                   # the gap between body and shoulder strap: sky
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
save("bag", layer == BAG, fill_hole=bottle)
# The empty pocket before the bottle arrives: also covers the bottle-shaped outline left on the bag.
# Shown only until the bottle lands, so the resting frame is still exactly the logo.
patch = bottle | (ndimage.binary_dilation(bottle, iterations=16) & navy & (layer == BAG) & (np.arange(h)[:, None] < np.nonzero(bottle)[0].max() - 4))
save("patch", np.zeros_like(fg), fill_hole=patch)
save("mat", layer == MAT)
save("bottle", bottle)
print("pixels", {k: int((layer == v).sum()) for k, v in {"mat": MAT, "bottle": BOTTLE, "bag": BAG}.items()})

# ---- v8: the bottle slides *into* the pocket --------------------------------------------
# A mesh layer (the pocket front) drawn above the bottle, and a bottle that continues below the
# rim, so it can disappear behind the mesh as it goes in.
ys, xs = np.nonzero(bottle)
rim = ys.max()                                   # lowest bottle pixel = pocket rim (orig coords)
bx0, bx1 = xs.min(), xs.max()
green = colour & (img[..., 1] > img[..., 0])      # mesh diamonds are green
glab, gn = ndimage.label(green & (np.arange(h)[:, None] > rim))
mesh_ids = [i for i, sl in enumerate(ndimage.find_objects(glab), 1) if sl and bx0 - 20 <= (sl[1].start + sl[1].stop) / 2 <= bx1 + 20]
mesh_col = np.isin(glab, mesh_ids)
mys, mxs = np.nonzero(mesh_col)
mesh_box = np.zeros_like(fg)
mesh_box[rim - 2: mys.max() + 16, mxs.min() - 16: mxs.max() + 17] = True
mesh = mesh_box & (layer == BAG)
save("mesh", mesh)

# bottle extended down (plain body + a navy base), hidden by the mesh once it's in
ext = np.zeros_like(fg)
out_rgb = rgb.copy()
EXT = 110
sil = bottle[rim - 100]                            # body silhouette above the cream band
body = rgb[rim - 100].copy()
for k in range(EXT):
    y = rim + 1 + k
    ext[y] = sil
    out_rgb[y][sil] = (11, 34, 48) if k >= EXT - 12 else body[sil]
rgb_backup = rgb
rgb = out_rgb
save("bottle", bottle | ext)
rgb = rgb_backup
print("mesh", int(mesh.sum()), "rim", int(rim))
