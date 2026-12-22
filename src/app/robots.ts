import type { MetadataRoute } from "next";
import { SITE } from "@/lib/catalog.server";

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/api/"] }, sitemap: `${SITE}/sitemap.xml` };
}
