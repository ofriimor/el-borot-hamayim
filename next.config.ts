import type { NextConfig } from "next";

const dev = process.env.NODE_ENV !== "production";
const db = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const dbWs = db.replace(/^http/, "ws");

/** Everything the app may load. Anything else is refused by the browser, even if something slipped into a page. */
const csp = [
  "default-src 'self'",
  // Next.js starts with small inline scripts; the map's Hebrew text plugin is WebAssembly.
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob:${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: https://upload.wikimedia.org https://tiles.openfreemap.org https://tile.openstreetmap.org ${db}`,
  "font-src 'self'",
  `connect-src 'self' blob: data: https://tiles.openfreemap.org https://tile.openstreetmap.org https://upload.wikimedia.org ${db} ${dbWs}${dev ? " ws:" : ""}`,
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // The assistant's first address.
  async redirects() {
    return [{ source: "/match", destination: "/naomi", permanent: true }];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // Vercel adds its comment toolbar to previews; it is not ours to allow, so the policy applies to production.
          ...(process.env.VERCEL_ENV === "preview" ? [] : [{ key: "Content-Security-Policy", value: csp.replace(/\s+/g, " ") }]),
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(self), payment=(), usb=(), geolocation=(self)" },
        ],
      },
      // The emails use the site's font, and a mail app loads it from another origin.
      { source: "/fonts/:file*", headers: [{ key: "Access-Control-Allow-Origin", value: "*" }] },
    ];
  },
};

export default nextConfig;
