# The view on the launch screen: the Eilat mountains from above Timna, looking south, as the sun comes up.
# The terrain is real (public terrain tiles, SRTM and others), stretched slightly upwards. The light, the mist in the
# valleys, the fine texture of the rock and the path are ours. The pack stands on the nearest ridge.
# python3 scripts/opening.py  → public/brand/opening-{phone,wide}-{dawn,day,pack}.webp   (needs numpy and Pillow)
import io, math, os, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image, ImageFilter

DEM = os.environ.get("DEM", "/tmp/ebh-dem") + "/"
os.makedirs(DEM, exist_ok=True)
Z, STRETCH, LAT, LON, SUN = 12, 1.25, 29.75, 34.95, 257
rgb = lambda s: np.array([int(s[i : i + 2], 16) for i in (0, 2, 4)], np.float32)
mix = lambda a, b, t: a * (1 - t[..., None]) + b * t[..., None]


def tile(a):
    f = f"{DEM}{Z}_{a[0]}_{a[1]}.png"
    if not os.path.exists(f):
        b = urllib.request.urlopen(f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{a[0]}/{a[1]}.png", timeout=30).read()
        open(f + str(os.getpid()), "wb").write(b)
        os.replace(f + str(os.getpid()), f)
    p = np.asarray(Image.open(f).convert("RGB")).astype(np.float32)
    return p[..., 0] * 256 + p[..., 1] + p[..., 2] / 256 - 32768


def heights(km):
    n = 2**Z
    x, y = (LON + 180) / 360 * n, (1 - math.asinh(math.tan(math.radians(LAT))) / math.pi) / 2 * n
    t = 40075 * math.cos(math.radians(LAT)) / n
    r = int(km / t) + 1
    X, Y = range(int(x) - r, int(x) + r + 1), range(int(y) - r, int(y) + r + 1)
    with ThreadPoolExecutor(12) as e:
        T = list(e.map(tile, [(i, j) for j in Y for i in X]))
    H = np.block([[T[j * len(X) + i] for i in range(len(X))] for j in range(len(Y))])
    k = np.exp(-(np.arange(-6, 7) ** 2) / (2 * 0.8**2))
    k /= k.sum()
    for ax in (0, 1):
        H = np.apply_along_axis(lambda v: np.convolve(np.pad(v, 6, "edge"), k, "valid"), ax, H)
    return H.astype(np.float32) * STRETCH, (x - X[0]) * 256, (y - Y[0]) * 256, t * 1000 / 256


def at(A, x, y, wrap=False):
    if wrap:
        n = A.shape[0]
        x, y = x % n, y % n
        i, j = x.astype(int) % n, y.astype(int) % n
        i1, j1 = (i + 1) % n, (j + 1) % n
    else:
        x, y = np.clip(x, 0, A.shape[1] - 2.01), np.clip(y, 0, A.shape[0] - 2.01)
        i, j = x.astype(int), y.astype(int)
        i1, j1 = i + 1, j + 1
    u, v = x - np.floor(x), y - np.floor(y)
    if not wrap:
        u, v = u * u * (3 - 2 * u) * 0.3 + u * 0.7, v * v * (3 - 2 * v) * 0.3 + v * 0.7
    return A[j, i] * (1 - u) * (1 - v) + A[j, i1] * u * (1 - v) + A[j1, i] * (1 - u) * v + A[j1, i1] * u * v


def rock(n=2048, slope=2.0, seed=5):
    """Weathered rock: ridged noise that repeats without a seam, about one metre high on average."""
    f = np.hypot(np.fft.fftfreq(n)[:, None], np.fft.fftfreq(n)[None])
    f[0, 0] = 1
    r = np.random.default_rng(seed)
    a = np.zeros((n, n))
    for lo, w in ((8 / n, 1.0), (40 / n, 0.45)):
        z = np.fft.ifft2(np.fft.fft2(r.normal(size=(n, n))) * f**-slope * (f > lo)).real
        a += w * -np.abs(z / z.std())
    return ((a - a.mean()) / a.std()).astype(np.float32)


def lit(H, m, el):
    """How much of the sun reaches every place, with the shadow the mountains throw on each other."""
    a, t = math.radians(SUN), math.tan(math.radians(el))
    full, H, m = H.shape, H[::2, ::2], m * 2
    yy, xx = np.mgrid[0 : H.shape[0], 0 : H.shape[1]].astype(np.float32)
    s = np.ones_like(H)
    for k in np.unique(np.geomspace(1, 85, 30).astype(int)):
        up = at(H, xx + math.sin(a) * k, yy - math.cos(a) * k) - H - k * m * t
        s = np.minimum(s, 1 - np.clip(up / (6 + k * m * 0.02), 0, 1))
    return np.asarray(Image.fromarray(s).resize(full[::-1], Image.BICUBIC))


def render(G, az, fov, w, h, horizon, near=1300, far=45000, up=450):
    """For every pixel: distance, height, place on the ground and slope."""
    H, cx, cy, m, gx, gy, R = G
    eye = float(at(H, np.array([cx]), np.array([cy]))[0]) + up * STRETCH
    f = w / 2 / math.tan(math.radians(fov / 2))
    c = (np.arange(w) - w / 2 + 0.5) / f
    a = math.radians(az)
    dx, dy = math.sin(a) + c * math.cos(a), -math.cos(a) + c * math.sin(a)
    img = np.zeros((h, w, 4), np.float32)
    img[..., 0] = -1
    top, d = np.full(w, h), near
    while d < far:
        x, y = cx + dx * d / m, cy + dy * d / m
        bend = d * d * (1 + c * c) / (2 * 6371000 * 1.16)
        z = at(H, x, y) + at(R, x * m / 3.2, y * m / 3.2, True) * 2.2 * min(1, 5000 / d)
        r = np.clip(np.ceil(h * horizon - (z - bend - eye) / d * f), 0, h).astype(int)
        n = top - r
        q = np.nonzero(n > 0)[0]
        if len(q):
            k = n[q]
            X = np.repeat(q, k)
            Y = np.repeat(r[q], k) + np.arange(k.sum()) - np.repeat(np.cumsum(k) - k, k)
            for ch, v in ((0, np.full(len(q), d)), (1, z[q] / STRETCH), (2, x[q]), (3, y[q])):
                img[Y, X, ch] = np.repeat(v, k)
            top[q] = r[q]
        d *= 1.0011
    return img


def path(img, w, h, pts, m, width):
    """A trail through these places of the picture, laid on the ground: it narrows and hides behind the hills by itself."""
    P = [img[min(h - 1, int(y * h)), int(x * w), 2:4] for x, y in pts]
    P = np.array([P[0]] + P + [P[-1]])
    L = []
    for i in range(1, len(P) - 2):
        for t in np.linspace(0, 1, 24, endpoint=False):
            L.append(0.5 * (2 * P[i] + (P[i + 1] - P[i - 1]) * t + (2 * P[i - 1] - 5 * P[i] + 4 * P[i + 1] - P[i + 2]) * t * t + (3 * P[i] - P[i - 1] - 3 * P[i + 1] + P[i + 2]) * t**3))
    L = np.array(L)
    best = np.full((h, w), 1e9, np.float32)
    by = np.nonzero((img[..., 0] > 0) & (img[..., 0] < 5000) & (np.abs(img[..., 2] - L[:, 0].mean()) < np.ptp(L[:, 0]) + 5) & (np.abs(img[..., 3] - L[:, 1].mean()) < np.ptp(L[:, 1]) + 5))
    X, Y = img[by][:, 2], img[by][:, 3]
    b = np.full(len(X), 1e9, np.float32)
    for p, q in zip(L, L[1:]):
        vx, vy = q - p
        k = np.clip(((X - p[0]) * vx + (Y - p[1]) * vy) / (vx * vx + vy * vy + 1e-9), 0, 1)
        b = np.minimum(b, (X - p[0] - k * vx) ** 2 + (Y - p[1] - k * vy) ** 2)
    best[by] = np.sqrt(b)
    return np.where(img[..., 0] > 0, 1 - np.clip((best * m - width * 0.4) / (width * 0.8), 0, 1), 0)


def paint(img, G, S, horizon, el, look, trail):
    dark, warm, mid, haze, zenith, low, sun = map(rgb, look)
    H, _, _, m, gx, gy, R = G
    d, z, x, y = np.moveaxis(img, 2, 0)
    h, w = d.shape
    t = np.clip(np.arange(h) / (h * horizon), 0, 1)[:, None] * np.ones(w)
    sky = mix(zenith, low, np.clip((t - 0.2) / 0.8, 0, 1) ** 1.6)
    u = np.linspace(0, 1, w)[None]
    glow = np.exp(-(((1.08 - u) / 0.62) ** 2) - ((1 - t) / 0.42) ** 2)
    sky = mix(sky, sun, glow * 0.75)
    far = np.clip(d, 1, None)
    k = 2.2 * np.clip(3800 / far, 0, 1.25)
    rx, ry = x * m / 3.2, y * m / 3.2
    e = 1.5
    nx = at(gx, x, y) + (at(R, rx + e, ry, True) - at(R, rx - e, ry, True)) / (2 * e * 3.2) * k
    ny = at(gy, x, y) + (at(R, rx, ry + e, True) - at(R, rx, ry - e, True)) / (2 * e * 3.2) * k
    a, b = math.radians(SUN), math.radians(el)
    n = 1 / np.sqrt(nx * nx + ny * ny + 1)
    l = np.clip((-nx * math.sin(a) * math.cos(b) + ny * math.cos(a) * math.cos(b) + math.sin(b)) * n, 0, 1) * (0.4 + 0.6 * at(S, x, y))
    open_sky = 0.5 + 0.5 * n
    c = mix(dark * open_sky[..., None], warm, np.clip(l * 1.9, 0, 1) ** 0.85)
    c = c * (1 + 0.05 * np.clip(at(R, rx * 0.37, ry * 0.37, True), -2, 2))[..., None]
    c = mix(c, mix(rgb("9fb0ae"), rgb("f6e3c6"), np.clip(l * 2.2 + 0.25, 0, 1)), trail * 0.55)
    fog = 1 - np.exp(-far / 26000 * (1 + 4.6 * np.exp(-np.clip(z - 300, 0, None) / 165)))
    c = mix(c, mid, np.clip(fog * 1.3, 0, 1) * 0.62)
    c = mix(c, mix(haze, sun, np.clip(glow.max(0)[None] * np.ones((h, 1)), 0, 1) * 0.6), fog**1.6 * 0.97)
    return np.where((d < 0)[..., None], sky, c)


def shadow_of(mask, h, w, px, py, n):
    """The pack's shadow: its own outline laid on the ground, away from the low sun and towards us, softer as it goes."""
    sh = np.zeros((h, w), np.float32)
    m = np.asarray(mask).astype(np.float32) / 255
    for r in range(n):
        up = (n - 1 - r) / n
        y, x = int(py + up * n * 0.34), int(px - n / 2 - up * n * 1.15)
        x0, x1 = max(0, x), min(w, x + n)
        if 0 <= y < h and x1 > x0:
            sh[y, x0:x1] = np.maximum(sh[y, x0:x1], m[r, x0 - x : x1 - x] * (1 - 0.75 * up))
    a = Image.fromarray((sh * 255).astype(np.uint8))
    near, soft = (np.asarray(a.filter(ImageFilter.GaussianBlur(n * q))).astype(np.float32) for q in (0.022, 0.07))
    k = np.clip((np.arange(h) - py) / (n * 0.34), 0, 1)[:, None]
    return (near * (1 - k) + soft * k) / 255


# dark side, lit side, distance, mist, top of the sky, low sky, the sky by the sun
DAWN = ("263a43", "5f7f8b", "86a4b1", "d3dbdc", "bfdce9", "dfe0dd", "e8ddd3")
DAY = ("2a3f46", "e0a26c", "8fabb3", "f6e9d8", "c6e3f1", "f6ebdb", "fbdcae")
# width, height, azimuth, field of view, horizon, size of the pack, the trail as places in the picture
VIEWS = {
    "phone": (1080, 2160, 190, 17, 0.56, 330, [(0.30, 0.995), (0.42, 0.93), (0.36, 0.875), (0.47, 0.83), (0.53, 0.812)]),
    "wide": (2200, 1375, 190, 34, 0.5, 310, [(0.40, 0.995), (0.45, 0.955), (0.43, 0.925), (0.49, 0.895), (0.515, 0.888)]),
}

if __name__ == "__main__":
    ss = int(os.environ.get("SS", 2))  # 1 for a quick look
    H, cx, cy, m = heights(45)
    gy, gx = np.gradient(H, m)
    G = (H, cx, cy, m, gx, gy, rock())
    S = {el: lit(H, m, el) for el in (5, 13)}
    for name, (w, h, az, fov, horizon, size, pts) in VIEWS.items():
        if len(sys.argv) > 1 and sys.argv[1] != name:
            continue
        img = render(G, az, fov, w * ss, h * ss, horizon)
        col = img[:, w * ss // 2, 0]
        jump = np.nonzero((col[1:] > 0) & (col[:-1] > col[1:] * 1.12))[0]
        ridge = [j for j in jump if j < h * ss * 0.89][-1] // ss
        px, py = w // 2, ridge + int(size * 0.10)
        trail = path(img[::ss, ::ss], w, h, pts, m, 11)
        trail = np.asarray(Image.fromarray((trail * 255).astype(np.uint8)).resize((w * ss, h * ss), Image.BICUBIC)).astype(np.float32) / 255
        art = Image.open("public/brand/pack-512.png").convert("RGBA")
        art = art.crop(art.getbbox())
        side = max(art.size)
        sq = Image.new("RGBA", (side, side))
        sq.paste(art, ((side - art.width) // 2, side - art.height))
        sq = sq.resize((size, size), Image.LANCZOS)
        cast = shadow_of(sq.split()[3], h, w, px, py - int(size * 0.03), size)
        yy, xx = np.mgrid[0:h, 0:w]
        touch = np.exp(-(((xx - px) / (size * 0.36)) ** 2) - ((yy - py + size * 0.03) / (size * 0.045)) ** 2) * 0.8
        for light, el, look, strong in (("dawn", 5, DAWN, 0.25), ("day", 13, DAY, 1.0)):
            a = paint(img, G, S[el], horizon, el, look, trail).reshape(h, ss, w, ss, 3).mean((1, 3))
            a = mix(a, rgb("1a3036"), np.maximum(cast * strong, touch) * 0.52)
            a += np.random.default_rng(2).normal(0, 1.0, (h, w, 1))
            Image.fromarray(np.clip(a + 0.5, 0, 255).astype(np.uint8)).save(f"public/brand/opening-{name}-{light}.webp", quality=93, method=6)
        # The pack on its own, in the same frame, so it can move by itself, in the light of the scene.
        q = np.asarray(sq).astype(np.float32)
        x, y = np.linspace(0, 1, size)[None, :, None], np.linspace(0, 1, size)[:, None, None]
        c = q[..., :3] * (np.array([0.84, 0.88, 0.92]) * (1 - x) + np.array([1.07, 1.01, 0.93]) * x) * (1 - 0.1 * y) + rgb("7d9aa3") * (0.04 + 0.08 * y)
        al = q[..., 3] / 255
        s = max(3, size // 60)
        edge = al * (1 - np.pad(al, ((s // 2, 0), (0, s)))[: size, s:])
        edge = np.asarray(Image.fromarray((edge * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(size / 260))).astype(np.float32) / 255
        c = mix(c, rgb("ffd9a0"), edge * al * 0.3)
        q[..., 3] *= 1 - 0.85 * np.clip((y[..., 0] - 0.945) / 0.05, 0, 1)
        layer = np.zeros((h, w, 4), np.uint8)
        layer[py - size : py, px - size // 2 : px - size // 2 + size] = np.dstack([np.clip(c, 0, 255), q[..., 3:]]).astype(np.uint8)
        Image.fromarray(layer).save(f"public/brand/opening-{name}-pack.webp", quality=92, method=6)
        print(name, "ridge", ridge)
