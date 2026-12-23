import type { MetadataRoute } from "next";
import { catalog, segmentCatalog, SITE } from "@/lib/catalog.server";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/trails", "/match", ...[...catalog().keys()].map((id) => `/trails/${id}`), ...[...segmentCatalog().keys()].map((id) => `/trails/${id}`), "/privacy", "/credits"].map((p) => ({ url: SITE + p }));
}
