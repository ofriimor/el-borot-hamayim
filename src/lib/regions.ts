import type { Region } from "./types";

/**
 * Each region gets one tone from the logo palette, used for its marker
 * on the passport's region chart. North is green, the coast blue, the centre earthy, the south red.
 */
export const REGION_TONE: Record<Region, { bg: string; fg: string }> = {
  golan: { bg: "#7E906A", fg: "#FFFFFF" },
  galilee: { bg: "#A7B78F", fg: "#253C40" },
  valleys: { bg: "#4E8486", fg: "#FFFFFF" },
  coast: { bg: "#5C9FCB", fg: "#FFFFFF" },
  jerusalem: { bg: "#B88157", fg: "#FFFFFF" },
  shfela: { bg: "#E9CFA0", fg: "#253C40" },
  deadsea: { bg: "#C99A6B", fg: "#253C40" },
  negev: { bg: "#D34C5B", fg: "#FFFFFF" },
  arava: { bg: "#B83A40", fg: "#FFFFFF" },
  national: { bg: "#253C40", fg: "#FFFFFF" },
};

export const REGION_ORDER: Region[] = ["golan", "galilee", "valleys", "coast", "jerusalem", "shfela", "deadsea", "negev", "arava", "national"];

export const REGION_NAMES: Record<Region, string> = {
  golan: "רמת הגולן והחרמון",
  galilee: "הגליל והכרמל",
  valleys: "העמקים",
  coast: "החוף והשרון",
  jerusalem: "ירושלים והרי יהודה",
  shfela: "השפלה וצפון הנגב",
  deadsea: "מדבר יהודה וים המלח",
  negev: "הנגב",
  arava: "הערבה ואילת",
  national: "לאורך הארץ",
};
