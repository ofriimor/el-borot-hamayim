import type { Region } from "./types";

/**
 * Each region gets one tone from the logo palette, used for its marker
 * on the passport's region chart. North is green, the coast blue, the centre earthy, the south red.
 */
export const REGION_TONE: Record<Region, { bg: string; fg: string }> = {
  golan: { bg: "#5C6B40", fg: "#FFFFFF" },
  galilee: { bg: "#7E906A", fg: "#FFFFFF" },
  valleys: { bg: "#A7B78F", fg: "#253C40" },
  coast: { bg: "#5C9FCB", fg: "#FFFFFF" },
  jerusalem: { bg: "#B88157", fg: "#FFFFFF" },
  shfela: { bg: "#E9CFA0", fg: "#253C40" },
  negev: { bg: "#D34C5B", fg: "#FFFFFF" },
  arava: { bg: "#B83A40", fg: "#FFFFFF" },
  national: { bg: "#253C40", fg: "#FFFFFF" },
};

export const REGION_ORDER: Region[] = ["golan", "galilee", "valleys", "coast", "jerusalem", "shfela", "negev", "arava", "national"];
