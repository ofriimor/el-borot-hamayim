import type { Region } from "./types";

/**
 * Each region gets a role from the original palette, used for its collection
 * header on the trails screen and its bar in the passport.
 */
export const REGION_TONE: Record<Region, { bg: string; fg: string }> = {
  golan: { bg: "#788D65", fg: "#FAF8F4" }, // Galilee Green
  galilee: { bg: "#293E43", fg: "#FAF8F4" }, // Deep Water
  valleys: { bg: "#9BD5D4", fg: "#293E43" }, // Spring Water
  coast: { bg: "#9BD5D4", fg: "#293E43" },
  jerusalem: { bg: "#DBC39D", fg: "#293E43" }, // Desert Sand
  shfela: { bg: "#DBC39D", fg: "#293E43" },
  negev: { bg: "#DA525D", fg: "#FAF8F4" }, // Eugenia Red
  arava: { bg: "#DA525D", fg: "#FAF8F4" },
  national: { bg: "#DA525D", fg: "#FAF8F4" }, // the length of the country, in the brand red
};

export const REGION_ORDER: Region[] = ["golan", "galilee", "valleys", "coast", "jerusalem", "shfela", "negev", "arava", "national"];
