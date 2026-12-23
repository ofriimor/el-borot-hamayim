import type { MetadataRoute } from "next";
import { catalog, segmentCatalog, SITE } from "@/lib/catalog.server";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/trails", "/naomi", ...[...catalog().keys()].map((id) => `/trails/${id}`), ...[...segmentCatalog().keys()].map((id) => `/trails/${id}`), "/privacy", "/terms", "/accessibility", "/contact", "/credits"].map((p) => ({ url: SITE + p }));
}
