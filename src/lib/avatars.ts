/** Naomi Shemer, who wrote "אל בורות המים": five small portraits that greet anyone without a photo of their own. */
export const NAOMI = [1, 2, 3, 4, 5] as const;
export const naomiSrc = (n: number) => `/avatars/naomi-${n}.webp`;

/** Spread evenly, and the same for everyone who looks at this person. */
export function naomiFor(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return ((h >>> 8) % NAOMI.length) + 1;
}

/** `url` is a photo address, a chosen portrait ("naomi:3"), or empty: then a portrait is dealt by `seed`. */
export function avatarSrc(url: string | null | undefined, seed: string): string {
  const m = /^naomi:([1-5])$/.exec(url ?? "");
  if (m) return naomiSrc(+m[1]);
  return url || naomiSrc(naomiFor(seed));
}
