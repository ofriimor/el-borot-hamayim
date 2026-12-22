import type { Metadata } from "next";
import { ANY_TRAIL, catalog, SITE } from "@/lib/catalog.server";

/** The page is drawn on the device, so its shell is static: links to it are fetched ahead and open at once.
 *  Every trail has its own shell; any other address is a real 404. */
export const dynamic = "force-static";
export const dynamicParams = false;
export const generateStaticParams = () => [ANY_TRAIL, ...catalog().keys()].map((id) => ({ id }));
type P = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const t = catalog().get((await params).id);
  if (!t) return { title: "מסלול", robots: { index: false } };
  const description = `${t.name}: ${t.line}. מפה, גרף גבהים, וסימון השבילים לפי סדר ההליכה.`;
  return {
    title: t.name,
    description,
    alternates: { canonical: `/trails/${t.id}` },
    openGraph: { title: t.name, description: t.line, url: `/trails/${t.id}`, images: [t.photo ? { url: t.photo.url, alt: t.name } : "/brand/og.png"] },
  };
}

export default async function Layout({ children, params }: P & { children: React.ReactNode }) {
  const t = catalog().get((await params).id);
  const about = t && {
    "@context": "https://schema.org",
    "@type": "TouristAttraction",
    name: t.name,
    description: t.line,
    url: `${SITE}/trails/${t.id}`,
    ...(t.photo ? { image: t.photo.url } : {}),
    ...(t.start ? { geo: { "@type": "GeoCoordinates", latitude: t.start[1], longitude: t.start[0] } } : {}),
  };
  return (
    <>
      {about && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(about).replace(/</g, "\\u003c") }} />}
      {children}
    </>
  );
}
