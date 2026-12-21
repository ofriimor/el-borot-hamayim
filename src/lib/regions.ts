import type { Region } from "./types";

/**
 * Each region gets one tone from the sky-and-earth palette, used for its marker
 * on the passport's region chart. North is green-blue, the centre earthy, the south desert.
 */
export const REGION_TONE: Record<Region, { bg: string; fg: string }> = {
  golan: { bg: "#5E8F7E", fg: "#FFFFFF" },
  galilee: { bg: "#3F8CAB", fg: "#FFFFFF" },
  valleys: { bg: "#7FB3C6", fg: "#FFFFFF" },
  coast: { bg: "#B2D2DE", fg: "#2E241D" },
  jerusalem: { bg: "#C9A27A", fg: "#2E241D" },
  shfela: { bg: "#A9895E", fg: "#FFFFFF" },
  negev: { bg: "#A65F35", fg: "#FFFFFF" },
  arava: { bg: "#7A4A2A", fg: "#FFFFFF" },
  national: { bg: "#2E241D", fg: "#FFFFFF" },
};

export const REGION_ORDER: Region[] = ["golan", "galilee", "valleys", "coast", "jerusalem", "shfela", "negev", "arava", "national"];
