import { parseForecast } from "@/lib/guide/weather";
import { todayIL } from "@/lib/guide/wishes";

/** The week's forecast for 175 places, by the Israel Meteorological Service, cached for half an hour. */
export const dynamic = "force-dynamic";
const URL_ = "https://ims.gov.il/sites/default/files/ims_data/xml_files/isr_cities_1week_6hr_forecast.xml";

export async function GET() {
  try {
    const r = await fetch(URL_, { cache: "no-store", signal: AbortSignal.timeout(12_000) });
    if (!r.ok) throw new Error(String(r.status));
    const f = parseForecast(await r.text(), todayIL());
    if (f.at.length < 50 || f.days.length < 2) throw new Error("empty");
    return Response.json(f, { headers: { "Cache-Control": "public, max-age=600, s-maxage=1800" } });
  } catch (e) {
    console.error("weather", e);
    return Response.json({ error: "unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
