// Generates PWA / Apple icons and the favicon from the brand mark (no external assets).
import { Resvg } from "@resvg/resvg-js";
import fs from "node:fs";
fs.mkdirSync("public/icons", { recursive: true });
const MARK = `<g transform="rotate(-8 60 60)">
<path d="M40 28 H80 a10 10 0 0 1 10 10 V49.3 H30 V38 a10 10 0 0 1 10 -10Z" fill="#FAF8F4"/>
<rect x="30" y="49.3" width="60" height="21.4" fill="#DA525D"/>
<path d="M30 70.7 H90 V82 a10 10 0 0 1 -10 10 H40 a10 10 0 0 1 -10 -10Z" fill="#9BD5D4"/></g>`;
// scale < 1 shrinks the mark inside the tile (maskable icons need a safe zone)
const icon = (scale = 1, rx = 0) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
<rect width="120" height="120" rx="${rx}" fill="#293E43"/>
<g transform="translate(${60 - 60 * scale} ${60 - 60 * scale}) scale(${scale})">${MARK}</g></svg>`;
const out = (svg, size, file) => fs.writeFileSync(file, new Resvg(svg, { fitTo: { mode: "width", value: size } }).render().asPng());
out(icon(1.05), 192, "public/icons/icon-192.png");
out(icon(1.05), 512, "public/icons/icon-512.png");
out(icon(0.8), 512, "public/icons/maskable-512.png");
out(icon(1.05), 180, "public/icons/apple-touch-icon.png");
out(icon(1.15, 27), 32, "public/icons/favicon-32.png");
fs.writeFileSync("public/icons/icon.svg", icon(1.15, 27));
console.log("icons ok");
