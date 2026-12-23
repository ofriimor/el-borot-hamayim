"use client";
import { durationStat, MAX_DURATION_MIN } from "./geo";
import { validDate } from "./store";

export type CardFormat = "story" | "portrait" | "square";
export type CardTemplate = "landscape" | "cartographic" | "achievement";
export const CARD_SIZE: Record<CardFormat, [number, number]> = { story: [1080, 1920], portrait: [1080, 1350], square: [1080, 1080] };

export interface CardData {
  trailName: string;
  segmentsLine: string | null;
  date: string; // YYYY-MM-DD
  distanceKm: number | null;
  durationMin: number | null;
  elevationM: number | null;
  points: number | null;
  route: [number, number][][];
  /** True when the route is the user's own GPS track (start/end can reveal home). */
  routeIsTrack: boolean;
  /** Passport template: running totals (optional). */
  totalPoints?: number | null;
  trailsDone?: number | null;
  /** A newly unlocked achievement, when this hike unlocked one. */
  achievement?: string | null;
}

export interface CardOptions {
  format: CardFormat;
  template?: CardTemplate;
  showDistance: boolean;
  showDuration: boolean;
  showElevation: boolean;
  showPoints: boolean;
  showRoute: boolean;
  hideEndpoints: boolean;
  photo: Blob | null;
  /** Who took the photo and its licence, when it is not the walker's own. */
  photoCredit?: string | null;
}

const P = { paper: "#F4F0E6", ivory: "#F4F0E6", sienna: "#D34C5B", olive: "#7E906A", slate: "#253C40", ink: "#253C40", mute: "#4F6466", spring: "#9DCFD0" };

export function heDate(d: string) {
  const [y, m, day] = d.split("-");
  return `${Number(day)}.${Number(m)}.${y}`;
}

async function ensureFonts() {
  if (typeof document === "undefined" || !document.fonts) return;
  await Promise.all([
    document.fonts.load('700 80px "Borot"', "אבג123%"),
    document.fonts.load('600 40px "Borot"', "אבג123%"),
    document.fonts.load('400 40px "Borot"', "אבג123%"),
  ]).catch(() => {});
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = () => rej(new Error("image"));
    i.src = src;
  });
}

function drawRoute(ctx: CanvasRenderingContext2D, lines: [number, number][][], box: { x: number; y: number; w: number; h: number }, color: string, width: number) {
  const all = lines.flat();
  if (all.length < 2) return;
  const k = Math.cos(((all.reduce((a, p) => a + p[1], 0) / all.length) * Math.PI) / 180);
  const xs = all.map((p) => p[0] * k),
    ys = all.map((p) => p[1]);
  const minX = Math.min(...xs),
    maxX = Math.max(...xs),
    minY = Math.min(...ys),
    maxY = Math.max(...ys);
  const s = Math.min(box.w / (maxX - minX || 1e-6), box.h / (maxY - minY || 1e-6));
  const ox = box.x + (box.w - (maxX - minX) * s) / 2;
  const oy = box.y + (box.h - (maxY - minY) * s) / 2;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  for (const l of lines) {
    ctx.beginPath();
    l.forEach(([lon, lat], i) => {
      const x = ox + (lon * k - minX) * s;
      const y = oy + (maxY - lat) * s;
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    });
    ctx.stroke();
  }
  ctx.restore();
}

function fitText(ctx: CanvasRenderingContext2D, text: string, font: (px: number) => string, maxW: number, start: number, min: number) {
  let px = start;
  ctx.font = font(px);
  while (px > min && ctx.measureText(text).width > maxW) {
    px -= 4;
    ctx.font = font(px);
  }
  return px;
}

export async function renderCard(data: CardData, o: CardOptions, backpackSvg?: string): Promise<HTMLCanvasElement> {
  await ensureFonts();
  const [W, H] = CARD_SIZE[o.format] ?? CARD_SIZE.story;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  ctx.direction = "rtl";
  ctx.textAlign = "right";
  ctx.textBaseline = "alphabetic";
  // Instagram Story keeps ~250 px clear at top and bottom for its own UI.
  const safeTop = o.format === "story" ? 250 : 80;
  const safeBottom = o.format === "story" ? 250 : 80;
  const M = 84;
  const template: CardTemplate = o.template ?? (o.photo ? "landscape" : "cartographic");
  void backpackSvg;
  const pack = await loadImage("/brand/pack-256.png").catch(() => null);
  const lines = o.showRoute ? data.route.filter((l) => l.length > 1) : [];

  if (template === "achievement") {
    // Deep Water, concentric rings like a stamp; the backpack is the hero.
    ctx.fillStyle = P.slate;
    ctx.fillRect(0, 0, W, H);
    const cy = safeTop + (H - safeTop - safeBottom) * 0.36;
    ctx.save();
    for (let i = 1; i < 14; i++) {
      ctx.strokeStyle = `rgba(157,207,208,${0.22 - i * 0.013})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(W / 2, cy, 90 + i * 46, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    const ps = Math.min(380, (H - safeTop - safeBottom) * 0.32);
    if (pack) ctx.drawImage(pack, (W - ps) / 2, cy - ps * 0.62, ps, ps);
    ctx.textAlign = "center";
    let y = cy + ps * 0.75;
    if (data.points) {
      ctx.fillStyle = P.paper;
      ctx.font = `700 ${Math.round(ps * 0.42)}px "Borot"`;
      ctx.fillText(`${data.points.toLocaleString("he-IL")}+`, W / 2, y);
      y += 64;
      ctx.font = '600 42px "Borot"';
      ctx.fillStyle = P.spring;
      ctx.fillText("מוצ׳ילות", W / 2, y);
      y += 34;
    }
    if (data.achievement) {
      y += 50;
      ctx.font = '600 34px "Borot"';
      ctx.fillStyle = P.ivory;
      ctx.fillText("הישג חדש", W / 2, y);
      y += 62;
      ctx.fillStyle = P.paper;
      fitText(ctx, data.achievement, (px) => `700 ${px}px "Borot"`, W - 2 * M, 64, 40);
      ctx.fillText(data.achievement, W / 2, y);
    }
    footer(ctx, data, W, H, M, safeBottom, true, true);
    brand(ctx, W, M, safeTop, true, pack);
    return c;
  }

  const dark = template === "landscape" && !!o.photo;
  if (dark) {
    const url = URL.createObjectURL(o.photo!);
    try {
      const img = await loadImage(url);
      const s2 = Math.max(W / img.width, H / img.height);
      ctx.drawImage(img, (W - img.width * s2) / 2, (H - img.height * s2) / 2, img.width * s2, img.height * s2);
    } finally {
      URL.revokeObjectURL(url);
    }
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "rgba(20,26,29,0.45)");
    g.addColorStop(0.22, "rgba(20,26,29,0.05)");
    g.addColorStop(0.5, "rgba(20,26,29,0.1)");
    g.addColorStop(1, "rgba(20,26,29,0.86)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  } else {
    // Cartographic: limestone with contour bands in sand, the route in Eugenia Red on top.
    ctx.fillStyle = P.paper;
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    const cx = W * 0.58,
      cy = H * 0.42;
    for (let i = 18; i >= 1; i--) {
      ctx.fillStyle = i % 2 ? "#E3F1F0" : P.paper;
      ctx.beginPath();
      for (let k = 0; k <= 72; k++) {
        const t = (k / 72) * Math.PI * 2;
        const wob = 1 + 0.08 * Math.sin(3 * t + i * 0.7) + 0.05 * Math.cos(5 * t - i);
        const x = cx + Math.cos(t) * i * 44 * wob * 1.15,
          y = cy + Math.sin(t) * i * 40 * wob;
        if (k) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Route
  const textBlock = o.format === "square" ? 440 : 560;
  const box = { x: M + 20, y: safeTop + 130, w: W - 2 * M - 40, h: H - safeTop - safeBottom - textBlock - 130 };
  if (lines.length && box.h > 160) {
    drawRoute(ctx, lines, box, dark ? "rgba(20,26,29,0.35)" : P.paper, 24);
    drawRoute(ctx, lines, box, dark ? P.paper : P.sienna, 10);
  }

  // Title block
  const fg = dark ? P.paper : P.slate;
  let y = H - safeBottom - textBlock + 70;
  if (data.segmentsLine) {
    ctx.fillStyle = dark ? P.spring : P.sienna;
    fitText(ctx, data.segmentsLine, (px) => `600 ${px}px "Borot"`, W - 2 * M, 46, 28);
    ctx.fillText(data.segmentsLine, W - M, y);
    y += 118;
  } else y += 60;
  ctx.fillStyle = fg;
  const tpx = fitText(ctx, data.trailName, (px) => `700 ${px}px "Borot"`, W - 2 * M, 136, 56);
  ctx.fillText(data.trailName, W - M, y);
  y += Math.round(tpx * 0.5);

  // Stats row
  const stats: { v: string; l: string; more?: string | null; pack?: boolean }[] = [];
  if (o.showDistance && data.distanceKm != null) stats.push({ v: data.distanceKm < 20 ? data.distanceKm.toFixed(1) : String(Math.round(data.distanceKm)), l: "ק״מ" });
  if (o.showDuration && data.durationMin) {
    const t = durationStat(data.durationMin);
    stats.push({ v: t.value, l: t.unit, more: t.rest });
  }
  if (o.showElevation && data.elevationM) stats.push({ v: data.elevationM.toLocaleString("he-IL"), l: "מ׳ עלייה" });
  if (o.showPoints && data.points) stats.push({ v: `${data.points}+`, l: "מוצ׳ילות", pack: true });
  const sy = H - safeBottom - 76;
  const colW = (W - 2 * M) / Math.max(1, stats.length);
  stats.forEach((st, i) => {
    const xr = W - M - i * colW;
    ctx.textAlign = "right";
    ctx.fillStyle = st.pack ? (dark ? P.paper : P.sienna) : fg;
    // With up to three numbers there is room for the pack beside the points.
    const withPack = st.pack && pack && stats.length < 4;
    fitText(ctx, st.v, (px) => `700 ${px}px "Borot"`, colW - (withPack ? 116 : 44), 104, 56);
    ctx.fillText(st.v, xr, sy);
    const vw = ctx.measureText(st.v).width;
    if (withPack) ctx.drawImage(pack!, xr - vw - 98, sy - 80, 88, 88);
    ctx.font = '600 38px "Borot"';
    ctx.fillStyle = dark ? "rgba(250,248,244,0.78)" : P.mute;
    ctx.fillText(st.l, xr, sy + 60);
    if (st.more) {
      fitText(ctx, st.more, (px) => `600 ${px}px "Borot"`, colW - 24, 32, 22);
      ctx.fillText(st.more, xr, sy + 104);
    }
  });

  // The licences of the photo and of the route line ask for a credit on the picture itself.
  const credit = [dark ? o.photoCredit : null, lines.length && !data.routeIsTrack ? "© OpenStreetMap" : null].filter(Boolean).join("  ·  ");
  if (credit) {
    ctx.save();
    ctx.direction = "ltr";
    ctx.textAlign = "left";
    ctx.fillStyle = dark ? "rgba(250,248,244,0.72)" : P.mute;
    fitText(ctx, credit, (px) => `500 ${px}px "Borot", system-ui, sans-serif`, W - 2 * M, 22, 14);
    ctx.fillText(credit, M, H - (o.format === "story" ? 170 : 26));
    ctx.restore();
  }

  brand(ctx, W, M, safeTop, dark, pack);
  ctx.textAlign = "left";
  ctx.font = '600 38px "Borot"';
  ctx.fillStyle = dark ? "rgba(250,248,244,0.9)" : P.mute;
  ctx.fillText(heDate(data.date), M, safeTop + 48);
  return c;
}

function brand(ctx: CanvasRenderingContext2D, W: number, M: number, top: number, dark: boolean, pack: HTMLImageElement | null) {
  ctx.save();
  ctx.textAlign = "right";
  if (pack) ctx.drawImage(pack, W - M - 92, top - 14, 92, 92);
  ctx.fillStyle = dark ? P.paper : P.slate;
  ctx.font = '700 52px "Borot"';
  ctx.fillText("אל בורות המים", W - M - (pack ? 108 : 0), top + 50);
  ctx.restore();
}

function footer(ctx: CanvasRenderingContext2D, data: CardData, W: number, H: number, M: number, safeBottom: number, dark: boolean, center: boolean) {
  ctx.save();
  ctx.textAlign = center ? "center" : "right";
  ctx.fillStyle = dark ? P.paper : P.slate;
  fitText(ctx, data.trailName, (px) => `700 ${px}px "Borot"`, W - 2 * M, 64, 38);
  const y = H - safeBottom - 120;
  ctx.fillText(data.trailName, center ? W / 2 : W - M, y);
  ctx.font = '600 30px "Borot"';
  ctx.fillStyle = dark ? "rgba(250,248,244,0.75)" : P.mute;
  const line = [data.segmentsLine, data.distanceKm != null ? `${data.distanceKm < 20 ? data.distanceKm.toFixed(1) : Math.round(data.distanceKm)} ק״מ` : null, heDate(data.date)].filter(Boolean).join(" · ");
  fitText(ctx, line, (px) => `600 ${px}px "Borot"`, W - 2 * M, 32, 22);
  ctx.fillText(line, center ? W / 2 : W - M, y + 56);
  ctx.restore();
}

export function canvasToBlob(c: HTMLCanvasElement): Promise<Blob> {
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("export failed"))), "image/png"));
}

// ---------- public link (no server: the summary travels in the URL fragment) ----------
export interface PublicSummary {
  n: string;
  s?: string;
  d: string;
  km?: number;
  min?: number;
  el?: number;
  p?: number;
  r?: [number, number][][];
}

export function encodeSummary(s: PublicSummary): string {
  const bytes = new TextEncoder().encode(JSON.stringify(s));
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeSummary(h: string): PublicSummary | null {
  try {
    const b64 = h.replace(/-/g, "+").replace(/_/g, "/");
    const bin = atob(b64 + "===".slice((b64.length + 3) % 4));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const o = JSON.parse(new TextDecoder().decode(bytes));
    if (typeof o?.n !== "string" || !validDate(o?.d)) return null;
    // The link is typed by anyone, so only fields of the right kind are used.
    const n = (v: unknown, max: number) => (typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= max ? v : undefined);
    const pair = (p: unknown): p is [number, number] => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]) && Math.abs(p[0]) <= 180 && Math.abs(p[1]) <= 85;
    const lines = (Array.isArray(o.r) ? o.r.slice(0, 50) : []).map((l: unknown) => (Array.isArray(l) ? l.filter(pair).slice(0, 2000) : [])).filter((l: unknown[]) => l.length > 1);
    const out = { n: o.n.slice(0, 120), d: o.d, s: typeof o.s === "string" ? o.s.slice(0, 200) : undefined, km: n(o.km, 3000), min: n(o.min, MAX_DURATION_MIN), el: n(o.el, 30000), p: n(o.p, 100000), r: lines.length ? lines : undefined };
    return Object.fromEntries(Object.entries(out).filter(([, v]) => v !== undefined)) as unknown as PublicSummary;
  } catch {
    return null;
  }
}

/** Reduce a route to at most `max` points total and 4 decimals (~10 m). */
export function compactRoute(lines: [number, number][][], max = 400): [number, number][][] {
  const total = lines.reduce((a, l) => a + l.length, 0);
  const step = Math.max(1, Math.ceil(total / max));
  return lines
    .map((l) => l.filter((_, i) => i % step === 0 || i === l.length - 1).map(([x, y]) => [+x.toFixed(4), +y.toFixed(4)] as [number, number]))
    .filter((l) => l.length > 1);
}
