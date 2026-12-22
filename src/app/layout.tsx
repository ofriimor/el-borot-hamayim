import type { Metadata, Viewport } from "next";
import "@fontsource/rubik/latin-400.css";
import "@fontsource/rubik/latin-600.css";
import "@fontsource/rubik/latin-700.css";
import "maplibre-gl/dist/maplibre-gl.css";
import "./globals.css";
import { SITE } from "@/lib/catalog.server";
import AppShell from "@/components/AppShell";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: "אל בורות המים", template: "%s · אל בורות המים" },
  description: "דרכון טיולים לשבילי ישראל: מוצאים מסלול, הולכים לפי הצבע, וצוברים מוצ׳ילות על כל טיול.",
  manifest: "/manifest.webmanifest",
  applicationName: "אל בורות המים",
  appleWebApp: { capable: true, title: "בורות המים", statusBarStyle: "default" },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/favicon-32.png", sizes: "32x32", type: "image/png" },
    ],
    apple: "/icons/apple-touch-icon.png",
  },
  openGraph: { type: "website", locale: "he_IL", siteName: "אל בורות המים", title: "אל בורות המים", description: "דרכון הטיולים של ישראל", images: [{ url: "/brand/og.png", width: 1200, height: 630, alt: "אל בורות המים" }] },
  twitter: { card: "summary_large_image" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#C6E3F1",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="he" dir="rtl">
      <head>
        <link rel="preload" href="/fonts/borot-800.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/numbers-800.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/borot-400.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
      </head>
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
