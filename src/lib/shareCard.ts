"use client";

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
  /** Required credit line when the background is a licensed photo. */
  photoCredit?: string | null;
  showDistance: boolean;
  showDuration: boolean;
  showElevation: boolean;
  showPoints: boolean;
  showRoute: boolean;
  hideEndpoints: boolean;
  photo: Blob | null;
}

const P = { paper: "#EAF6FE", ivory: "#FEEAC9", sienna: "#DF4E53", olive: "#7F915D", slate: "#0B2230", ink: "#0B2230", mute: "#6F6259", spring: "#B3E3FD" };

export function heDate(d: string) {
  const [y, m, day] = d.split("-");
  return `${Number(day)}.${Number(m)}.${y}`;
}

function fmtDuration(min: number) {
  const h = Math.floor(min / 60),
    m = Math.round(min % 60);
  return h ? `${h}:${String(m).padStart(2, "0")}` : `${m}`;
}

async function ensureFonts() {
  if (typeof document === "undefined" || !document.fonts) return;
  await Promise.all([
    document.fonts.load('400 80px "Secular One"', "אבג"),
    document.fonts.load('700 40px "Assistant"', "אבג"),
    document.fonts.load('400 40px "Assistant"', "אבג"),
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

function drawMark(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, onDark: boolean) {
  ctx.save();
  ctx.fillStyle = onDark ? P.paper : P.slate;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = onDark ? P.slate : P.ivory;
  ctx.lineWidth = r * 0.045;
  [0.8, 0.6, 0.4].forEach((f, i) => {
    ctx.globalAlpha = 0.35 + i * 0.22;
    ctx.beginPath();
    ctx.arc(cx, cy, r * f, 0, Math.PI * 2);
    ctx.stroke();
  });
  ctx.globalAlpha = 1;
  ctx.fillStyle = onDark ? P.slate : P.ivory;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.19, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = P.sienna;
  ctx.lineWidth = r * 0.085;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.56, cy + r * 0.81);
  ctx.bezierCurveTo(cx - r * 0.3, cy + r * 0.4, cx - r * 0.1, cy + r * 0.45, cx, cy);
  ctx.stroke();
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

export async function renderCard(data: CardData, o: CardOptions, backpackSvg: string): Promise<HTMLCanvasElement> {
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
  const pack = await loadImage("data:image/svg+xml;charset=utf-8," + encodeURIComponent(backpackSvg)).catch(() => null);
  const lines = data.route.filter((l) => l.length > 1);

  if (template === "achievement") {
    // Deep Water, concentric rings like a stamp; the backpack is the hero.
    ctx.fillStyle = P.slate;
    ctx.fillRect(0, 0, W, H);
    const cy = safeTop + (H - safeTop - safeBottom) * 0.36;
    ctx.save();
    for (let i = 1; i < 14; i++) {
      ctx.strokeStyle = `rgba(155,213,212,${0.2 - i * 0.012})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(W / 2, cy, 90 + i * 46, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    const ps = Math.min(380, (H - safeTop - safeBottom) * 0.32);
    if (pack) ctx.drawImage(pack, (W - ps) / 2, cy - ps * 0.6, ps, ps * 1.16);
    ctx.textAlign = "center";
    let y = cy + ps * 0.75;
    if (data.points) {
      ctx.fillStyle = P.paper;
      ctx.font = `400 ${Math.round(ps * 0.42)}px "Secular One"`;
      ctx.fillText(`${data.points.toLocaleString("he-IL")}+`, W / 2, y);
      y += 64;
      ctx.font = '700 42px "Assistant"';
      ctx.fillStyle = P.spring;
      ctx.fillText("מוצ׳ילות", W / 2, y);
      y += 34;
    }
    if (data.achievement) {
      y += 50;
      ctx.font = '700 34px "Assistant"';
      ctx.fillStyle = P.ivory;
      ctx.fillText("הישג חדש", W / 2, y);
      y += 62;
      ctx.fillStyle = P.paper;
      fitText(ctx, data.achievement, (px) => `400 ${px}px "Secular One"`, W - 2 * M, 64, 40);
      ctx.fillText(data.achievement, W / 2, y);
    }
    footer(ctx, data, W, H, M, safeBottom, true, true);
    brand(ctx, W, M, safeTop, true);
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
      ctx.fillStyle = i % 2 ? "#E4F4FE" : P.paper;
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
  const textBlock = o.format === "square" ? 420 : 520;
  const box = { x: M + 20, y: safeTop + 90, w: W - 2 * M - 40, h: H - safeTop - safeBottom - textBlock - 90 };
  if (lines.length && box.h > 160) {
    drawRoute(ctx, lines, box, dark ? "rgba(20,26,29,0.35)" : P.paper, 24);
    drawRoute(ctx, lines, box, dark ? P.paper : P.sienna, 10);
  }

  // Title block
  const fg = dark ? P.paper : P.slate;
  let y = H - safeBottom - textBlock + 70;
  if (data.segmentsLine) {
    ctx.fillStyle = dark ? P.spring : P.sienna;
    fitText(ctx, data.segmentsLine, (px) => `700 ${px}px "Assistant"`, W - 2 * M, 40, 26);
    ctx.fillText(data.segmentsLine, W - M, y);
    y += 92;
  } else y += 40;
  ctx.fillStyle = fg;
  const tpx = fitText(ctx, data.trailName, (px) => `400 ${px}px "Secular One"`, W - 2 * M, 100, 52);
  ctx.fillText(data.trailName, W - M, y);
  y += Math.round(tpx * 0.5);

  // Stats row
  const stats: { v: string; l: string; pack?: boolean }[] = [];
  if (data.distanceKm != null) stats.push({ v: data.distanceKm < 20 ? data.distanceKm.toFixed(1) : String(Math.round(data.distanceKm)), l: "ק״מ" });
  if (o.showDuration && data.durationMin) stats.push({ v: fmtDuration(data.durationMin), l: "משך" });
  if (data.elevationM) stats.push({ v: data.elevationM.toLocaleString("he-IL"), l: "מ׳ עלייה" });
  if (o.showPoints && data.points) stats.push({ v: `${data.points}+`, l: "מוצ׳ילות", pack: true });
  const sy = H - safeBottom - 110;
  const colW = (W - 2 * M) / Math.max(1, stats.length);
  stats.forEach((st, i) => {
    const xr = W - M - i * colW;
    ctx.textAlign = "right";
    ctx.fillStyle = st.pack ? (dark ? P.paper : P.sienna) : fg;
    ctx.font = '400 76px "Secular One"';
    ctx.fillText(st.v, xr, sy);
    const vw = ctx.measureText(st.v).width;
    if (st.pack && pack) ctx.drawImage(pack, xr - vw - 66, sy - 62, 54, 63);
    ctx.font = '700 28px "Assistant"';
    ctx.fillStyle = dark ? "rgba(250,248,244,0.78)" : P.mute;
    ctx.fillText(st.l, xr, sy + 46);
  });

  brand(ctx, W, M, safeTop, dark);
  ctx.textAlign = "left";
  ctx.font = '700 30px "Assistant"';
  ctx.fillStyle = dark ? "rgba(250,248,244,0.85)" : P.mute;
  ctx.fillText(heDate(data.date), M, safeTop + 42);
  if (dark && o.photoCredit) drawCredit(ctx, o.photoCredit, H, safeBottom);
  return c;
}

function brand(ctx: CanvasRenderingContext2D, W: number, M: number, top: number, dark: boolean) {
  ctx.save();
  ctx.textAlign = "right";
  drawMark(ctx, W - M - 26, top + 30, 26, dark);
  ctx.fillStyle = dark ? P.paper : P.slate;
  ctx.font = '400 36px "Secular One"';
  ctx.fillText("אל בורות המים", W - M - 70, top + 43);
  ctx.restore();
}

function footer(ctx: CanvasRenderingContext2D, data: CardData, W: number, H: number, M: number, safeBottom: number, dark: boolean, center: boolean) {
  ctx.save();
  ctx.textAlign = center ? "center" : "right";
  ctx.fillStyle = dark ? P.paper : P.slate;
  fitText(ctx, data.trailName, (px) => `400 ${px}px "Secular One"`, W - 2 * M, 64, 38);
  const y = H - safeBottom - 120;
  ctx.fillText(data.trailName, center ? W / 2 : W - M, y);
  ctx.font = '700 30px "Assistant"';
  ctx.fillStyle = dark ? "rgba(250,248,244,0.75)" : P.mute;
  const line = [data.segmentsLine, data.distanceKm != null ? `${data.distanceKm < 20 ? data.distanceKm.toFixed(1) : Math.round(data.distanceKm)} ק״מ` : null, heDate(data.date)].filter(Boolean).join(" · ");
  fitText(ctx, line, (px) => `700 ${px}px "Assistant"`, W - 2 * M, 32, 22);
  ctx.fillText(line, center ? W / 2 : W - M, y + 56);
  ctx.restore();
}

function drawCredit(ctx: CanvasRenderingContext2D, credit: string, H: number, safeBottom: number) {
  ctx.save();
  ctx.textAlign = "left";
  ctx.direction = "ltr";
  ctx.font = '400 20px "Assistant"';
  ctx.fillStyle = "rgba(250,248,244,0.7)";
  ctx.fillText(`Photo: ${credit}`.slice(0, 90), 40, H - Math.max(30, safeBottom - 40));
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
    if (typeof o?.n !== "string" || typeof o?.d !== "string") return null;
    return o;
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
