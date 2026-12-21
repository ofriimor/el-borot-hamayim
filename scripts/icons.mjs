// Generates PWA / Apple icons and the favicon from the brand mark (the pack) — no external assets.
import { Resvg } from "@resvg/resvg-js";
import fs from "node:fs";
fs.mkdirSync("public/icons", { recursive: true });
const MARK = `<defs>
    <linearGradient id="body" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#9A6440"/><stop offset=".55" stop-color="#8A5636"/><stop offset="1" stop-color="#6F432A"/>
    </linearGradient>
    <linearGradient id="lid" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#6E4328"/><stop offset="1" stop-color="#5A341F"/>
    </linearGradient>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#CFE4EC"/><stop offset="1" stop-color="#9CC5D4"/>
    </linearGradient>
    <clipPath id="win"><rect x="50" y="98" width="60" height="44" rx="13"/></clipPath>
  </defs>
  
  
  <path d="M70 26c0-9 20-9 20 0" fill="none" stroke="#4A2C1A" stroke-width="5" stroke-linecap="round"/>
  
  <path d="M42 52c-9 14-12 36-10 62" fill="none" stroke="#4A2C1A" stroke-width="9" stroke-linecap="round"/>
  <path d="M118 52c9 14 12 36 10 62" fill="none" stroke="#4A2C1A" stroke-width="9" stroke-linecap="round"/>
  
  <path d="M36 100h-6c-7 0-11 5-11 12v30c0 8 5 13 13 13h6z" fill="#F7F3EE"/>
  <path d="M124 100h6c7 0 11 5 11 12v30c0 8-5 13-13 13h-6z" fill="#E6D5BF"/>
  <path d="M20 114h16M140 114h-16" stroke="#fff" stroke-opacity=".6" stroke-width="2.2" stroke-linecap="round"/>
  
  <path d="M52 38h56c12 0 19 7 20 19l4 86c.6 12-6 19-18 19H46c-12 0-18.6-7-18-19l4-86c1-12 8-19 20-19z" fill="url(#body)"/>
  
  <path d="M40 70c-1 20-2 46-3 70" stroke="#B57E57" stroke-width="3" stroke-linecap="round" opacity=".6"/>
  
  <path d="M38 50c2-14 16-22 42-22s40 8 42 22l1.5 20c.4 6-3 9-9 9H45.5c-6 0-9.4-3-9-9z" fill="url(#lid)"/>
  <path d="M46 60c0 0 10-6 34-6s34 6 34 6" fill="none" stroke="#E9D8C2" stroke-width="1.8" stroke-dasharray="3 3.5" stroke-linecap="round" opacity=".9"/>
  <path d="M52 40c6-3 15-5 28-5" stroke="#8A5A3A" stroke-width="3" stroke-linecap="round" opacity=".8"/>
  
  <path d="M60 74v18M100 74v18" stroke="#3E2416" stroke-width="5.5" stroke-linecap="round"/>
  <rect x="55" y="85" width="10" height="8" rx="2.4" fill="#E9D8C2"/>
  <rect x="95" y="85" width="10" height="8" rx="2.4" fill="#E9D8C2"/>
  
  <rect x="48" y="96" width="64" height="48" rx="15" fill="#5A341F" opacity=".35"/>
  <rect x="50" y="98" width="60" height="44" rx="13" fill="url(#sky)"/>
  <g clip-path="url(#win)">
    <circle cx="94" cy="112" r="6" fill="#F7F3EE" opacity=".95"/>
    <path d="M44 134l16-16 9 8 14-15 30 25v12H44z" fill="#C9A27A"/>
    <path d="M44 140l20-12 12 6 16-9 24 15v8H44z" fill="#9A6440"/>
    <path d="M58 146c6-5 13-4 16-9s7-9 13-9 6-6 8-9" fill="none" stroke="#F7F3EE" stroke-width="2.4" stroke-dasharray="1 4.2" stroke-linecap="round"/>
  </g>
  <rect x="50" y="98" width="60" height="44" rx="13" fill="none" stroke="#E9D8C2" stroke-width="1.6" stroke-dasharray="3 3.5" opacity=".85"/>
  
  <path d="M80 92v6" stroke="#E9D8C2" stroke-width="2.2" stroke-linecap="round"/>
`;
// The pack is drawn in a 160×180 box; scale < 1 leaves the safe zone maskable icons need.
const icon = (scale = 1, rx = 0) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180">
<rect width="180" height="180" rx="${rx}" fill="#B2D2DE"/>
<g transform="translate(${90 - 80 * scale} ${94 - 96 * scale}) scale(${scale})">${MARK}</g></svg>`;
const out = (svg, size, file) => fs.writeFileSync(file, new Resvg(svg, { fitTo: { mode: "width", value: size } }).render().asPng());
out(icon(0.86), 192, "public/icons/icon-192.png");
out(icon(0.86), 512, "public/icons/icon-512.png");
out(icon(0.7), 512, "public/icons/maskable-512.png");
out(icon(0.86), 180, "public/icons/apple-touch-icon.png");
out(icon(0.98, 40), 32, "public/icons/favicon-32.png");
fs.writeFileSync("public/icons/icon.svg", icon(0.98, 40));
console.log("icons ok");
