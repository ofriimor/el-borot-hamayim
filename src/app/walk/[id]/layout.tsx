import type { Metadata } from "next";
import { ANY_TRAIL, catalog } from "@/lib/catalog.server";

/** The page is drawn on the device, so its shell is static: links to it are fetched ahead and open at once.
 *  Every trail has its own shell; any other address is a real 404. */
export const dynamic = "force-static";
export const dynamicParams = false;
export const generateStaticParams = () => [ANY_TRAIL, ...catalog().keys()].map((id) => ({ id }));
type P = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const t = catalog().get((await params).id);
  return { title: t ? `${t.name}, לפי הצבע` : "לכו לפי הצבע", robots: { index: false }, alternates: t ? { canonical: `/trails/${t.id}` } : undefined };
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
