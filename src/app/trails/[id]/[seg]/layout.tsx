import type { Metadata } from "next";
import { segmentCatalog, segmentParams } from "@/lib/catalog.server";

export const dynamic = "force-static";
export const dynamicParams = false;
export const generateStaticParams = segmentParams;
type P = { params: Promise<{ id: string; seg: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { id, seg } = await params;
  const s = segmentCatalog().get(`${id}/${seg}`);
  if (!s) return { title: "מקטע", robots: { index: false } };
  const title = `${s.name}, ${s.of}`;
  return {
    title,
    description: `${s.line}. מפה, גרף גבהים, מה יש בדרך ואיך מגיעים.`,
    alternates: { canonical: `/trails/${s.id}` },
    openGraph: { title, description: s.line, url: `/trails/${s.id}`, images: [s.photo ? { url: s.photo.url, alt: s.of } : "/brand/og.png"] },
  };
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
