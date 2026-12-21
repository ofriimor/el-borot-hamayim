import type { Region } from "./types";

/**
 * Each region gets one tone from the logo palette, used for its marker
 * on the passport's region chart. North is green, the coast blue, the centre earthy, the south red.
 */
export const REGION_TONE: Record<Region, { bg: string; fg: string }> = {
  golan: { bg: "#5C6B40", fg: "#FFFFFF" },
  galilee: { bg: "#7F915D", fg: "#FFFFFF" },
  valleys: { bg: "#A9BC86", fg: "#0B2230" },
  coast: { bg: "#5C9FCB", fg: "#FFFFFF" },
  jerusalem: { bg: "#B88157", fg: "#FFFFFF" },
  shfela: { bg: "#F2C98F", fg: "#0B2230" },
  negev: { bg: "#DF4E53", fg: "#FFFFFF" },
  arava: { bg: "#B83A40", fg: "#FFFFFF" },
  national: { bg: "#0B2230", fg: "#FFFFFF" },
};

export const REGION_ORDER: Region[] = ["golan", "galilee", "valleys", "coast", "jerusalem", "shfela", "negev", "arava", "national"];
