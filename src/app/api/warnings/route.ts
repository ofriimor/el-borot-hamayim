import { parseWarnings, type Area, type Warning } from "@/lib/guide/weather";

/** Flood, storm and heat warnings in force, by the Israel Meteorological Service. Kept for five minutes at most. */
export const dynamic = "force-dynamic";
const AREAS: Area[] = ["north", "center", "south"];
const KINDS: Warning["kind"][] = ["flood", "storm", "fire"];

export async function GET() {
  try {
    const all = await Promise.all(
      AREAS.flatMap((a) =>
        KINDS.map(async (k) => {
          const r = await fetch(`https://ims.gov.il/sites/default/files/ims_data/rss/alert/rssAlert_${k}_${a}_he.xml`, { cache: "no-store", signal: AbortSignal.timeout(8_000) });
          const s = r.ok ? await r.text() : "";
          if (!s.includes("<channel>")) throw new Error(`${k} ${a} ${r.status}`);
          return parseWarnings(s, a, k);
        }),
      ),
    );
    return Response.json({ list: all.flat() }, { headers: { "Cache-Control": "public, max-age=60, s-maxage=300" } });
  } catch (e) {
    // One missing file could be the one with the flood in it: say "not known", never "no warnings".
    console.error("warnings", e);
    return Response.json({ error: "unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
