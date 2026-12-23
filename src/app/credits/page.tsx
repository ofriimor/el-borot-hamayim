"use client";
import Link from "next/link";
import { useMemo } from "react";
import { useTrailData } from "@/lib/data";
import type { Photo } from "@/lib/types";

/** Every credit in one place, so photos and the map can stay clean everywhere else. */
export default function CreditsPage() {
  const { data } = useTrailData();
  const photos = useMemo(() => {
    const seen = new Map<string, { photo: Photo; name: string }>();
    for (const c of data?.covers ?? []) seen.set(c.url, { photo: c, name: c.name });
    for (const t of data?.trails ?? []) {
      if (t.photo && !seen.has(t.photo.url)) seen.set(t.photo.url, { photo: t.photo, name: t.nameHe });
      for (const s of t.segments) if (s.photo && !seen.has(s.photo.url)) seen.set(s.photo.url, { photo: s.photo, name: `${t.nameHe} · ${s.nameHe}` });
    }
    return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name, "he"));
  }, [data]);

  return (
    <div className="max-w-3xl mx-auto px-[var(--page-x)] lg:px-8 pt-[calc(var(--safe-top)+1.25rem)] lg:pt-8">
      <Link href="/profile" className="inline-flex min-h-[44px] items-center text-[14px] font-semibold text-slate">
        → הדרכון
      </Link>
      <h1 className="mt-3 text-[2rem] leading-none text-slate">קרדיטים</h1>

      <section className="mt-6 card p-5 text-[14.5px] leading-relaxed text-ink">
        <h2 className="text-[1.1rem] text-slate">מפה ונתוני מסלולים</h2>
        <p className="mt-1">
          נתוני המפה והשבילים ©{" "}
          <a className="link" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
            תורמי OpenStreetMap
          </a>{" "}
          (ODbL). רקע המפה:{" "}
          <a className="link" href="https://openfreemap.org" target="_blank" rel="noreferrer">
            OpenFreeMap
          </a>{" "}
          ·{" "}
          <a className="link" href="https://openmaptiles.org" target="_blank" rel="noreferrer">
            OpenMapTiles
          </a>
          . תחזית ואזהרות:{" "}
          <a className="link" href="https://ims.gov.il/he" target="_blank" rel="noreferrer">
            השירות המטאורולוגי הישראלי
          </a>
          . רשימת היישובים: israel-geolocation, ברישיון MIT.
        </p>
      </section>

      <section className="mt-4 card p-5">
        <h2 className="text-[1.1rem] text-slate">צילומים</h2>
        <p className="mt-1 text-[13.5px] text-mute">כל התמונות מ־Wikimedia Commons, ברישיונות פתוחים. הספרות בגופן: Montserrat, ברישיון SIL OFL. האיורים של נעמי שמר לפי צילום מהארכיון שלה, הספרייה הלאומית.</p>
        <ul className="mt-3 divide-y divide-rule">
          {photos.map(({ photo, name }) => (
            <li key={photo.url} className="py-2.5 text-[13.5px]">
              <div className="font-semibold text-slate">{name}</div>
              <a className="text-mute underline-offset-2 hover:underline" dir="ltr" href={photo.page ?? photo.url} target="_blank" rel="noreferrer">
                {photo.credit}
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
