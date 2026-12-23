import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { readCredit } from "@/lib/licence";

const read = (f: string) => JSON.parse(readFileSync(f, "utf8"));

it("splits a credit into author, licence and the licence's address", () => {
  expect(readCredit("Anagoria · CC BY-SA 4.0")).toEqual({ author: "Anagoria", licence: "CC BY-SA 4.0", url: "https://creativecommons.org/licenses/by-sa/4.0/" });
  expect(readCredit("Someone · CC0").url).toContain("/zero/1.0/");
  expect(readCredit("A · B · Public domain")).toEqual({ author: "A · B", licence: "Public domain", url: null });
});

it("every photo names its author and page, and every Creative Commons licence has an address", () => {
  const all = [...(Object.values(read("data/photos.json")) as ({ credit: string; page?: string } | null)[]), ...read("data/covers.json")].filter(Boolean);
  expect(all.length).toBeGreaterThan(300);
  for (const p of all) {
    const c = readCredit(p!.credit);
    expect(c.author, p!.page).not.toBe("");
    expect(p!.page).toMatch(/^https:\/\/commons\.wikimedia\.org\//);
    if (c.licence.startsWith("CC")) expect(c.url, p!.credit).not.toBeNull();
  }
});
