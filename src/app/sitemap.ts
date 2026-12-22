import type { MetadataRoute } from "next";
import { catalog, SITE } from "@/lib/catalog.server";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/trails", ...[...catalog().keys()].map((id) => `/trails/${id}`), "/privacy", "/credits"].map((p) => ({ url: SITE + p }));
}
