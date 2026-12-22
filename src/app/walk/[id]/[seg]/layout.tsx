import type { Metadata } from "next";
import { segmentCatalog, segmentParams } from "@/lib/catalog.server";

export const dynamic = "force-static";
export const dynamicParams = false;
export const generateStaticParams = segmentParams;

export async function generateMetadata({ params }: { params: Promise<{ id: string; seg: string }> }): Promise<Metadata> {
  const { id, seg } = await params;
  const s = segmentCatalog().get(`${id}/${seg}`);
  return { title: s ? `${s.name}, לפי הצבע` : "לכו לפי הצבע", robots: { index: false }, alternates: s ? { canonical: `/trails/${s.id}` } : undefined };
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
