<div align="center" dir="rtl">

<img src="docs/brand/app-icon.png" width="104" alt="אל בורות המים" />

# אל בורות המים

**דרכון הטיולים של ישראל** · כל השבילים המסומנים בארץ על מפה אחת, סימון מה שעשיתם, איסוף מוצ׳ילות ויומן טיולים.

[**el-borot-hamayim.vercel.app**](https://el-borot-hamayim.vercel.app)

<img src="docs/screens/trails.jpg" width="190" alt="השבילים" /> <img src="docs/screens/trail.jpg" width="190" alt="עמוד מסלול" /> <img src="docs/screens/passport.jpg" width="190" alt="הדרכון" /> <img src="docs/screens/journal.jpg" width="190" alt="יומן" />

</div>

<div dir="rtl">

## במה מדובר

- **מפה** – כ־300 מסלולים מסומנים, מקטעי שבילים ארוכים, מקובצים ונצבעים לפי מה שעשיתם.
- **מסלול** – תמונה מהשטח, אורך, עלייה, זמן, קושי, איך מגיעים ולבבות מהקהילה.
- **דרכון ויומן** – מוצ׳ילות, שישה הישגים, חברים, ויומן עם כרטיס שיתוף לאינסטגרם.

אפליקציית ווב (PWA) בעברית, מותקנת למסך הבית ועובדת גם בלי רשת.

## ארכיטקטורה

```mermaid
flowchart RL
  OSM[(OpenStreetMap<br/>Overpass)] -->|ingest.mjs בזמן build| DATA[public/data<br/>מסלולים ומקטעים]
  WC[(Wikimedia Commons)] -->|geo-photos.mjs| PH[data/photos.json]
  PH --> DATA
  DATA --> APP[Next.js 15 · React 19<br/>Vercel]
  TILES[(OpenFreeMap)] --> MAP[MapLibre GL]
  MAP --> APP
  APP <--> LOCAL[(המכשיר<br/>יומן · תמונות)]
  APP <--> SB[(Supabase<br/>Auth · Postgres RLS · Storage)]
```

| שכבה | מה ואיך |
|---|---|
| **נתוני מסלולים** | `scripts/ingest.mjs` רץ לפני כל build ושולף מ־Overpass את כל יחסי `route=hiking` בישראל: שבילים ארוכים עם המקטעים שלהם ומסלולי יום. כפילויות, שברים ושבילי אופניים מסוננים. אם Overpass לא זמין, נעשה שימוש ב־snapshot שמור ב־`data/snapshot`. |
| **תמונות** | `scripts/geo-photos.mjs` מחפש ב־Commons תמונות שצולמו **ליד המסלול עצמו** (התחלה, אמצע וסוף), רק ברישיונות פתוחים, ומסנן שלטים, אנשים ורכבים. התוצאה שמורה ב־`data/photos.json`. |
| **מפה** | MapLibre עם אריחי וקטור של OpenFreeMap. העיצוב מוחל על הסגנון לפני יצירת המפה, כך שהפריים הראשון כבר בצבעי האפליקציה. ללא WebGL נטען Leaflet. |
| **היומן** | Local-first: טיולים ב־localStorage ותמונות ב־IndexedDB. הם לא עולים לשרת. |
| **חברתי** | Supabase: התחברות, פרופיל, חברים, חדרים ותמונת פרופיל (Storage). כל טבלה מוגנת ב־Row Level Security. |
| **לבבות** | פעם אחת למכשיר, דרך פונקציות RPC בלבד. רק הסכום ציבורי, ואף אחד לא רואה מי סימן לב. |

**מוצ׳ילות** = (ק״מ × 5 + שעות × 6 + מטרי עלייה ÷ 50) × מקדם קושי, רק בפעם הראשונה שמסמנים מסלול.

## מקורות ורישיונות

מסלולים © תורמי [OpenStreetMap](https://www.openstreetmap.org/copyright) (ODbL) · רקע מפה [OpenFreeMap](https://openfreemap.org) / OpenMapTiles · תמונות [Wikimedia Commons](https://commons.wikimedia.org) (CC BY / BY-SA / CC0), עם קרדיט מלא בעמוד הקרדיטים באפליקציה · תיאורים מוויקיפדיה (CC BY-SA). תוכן מאתרי טיולים מסחריים לא מועתק, ויש רק קישור אליהם.

## הרצה מקומית

```bash
npm install
cp .env.example .env.local   # NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY (לא חובה)
npm run dev
```

`npm test` מריץ את הבדיקות (Vitest). מיגרציות מסד הנתונים נמצאות ב־`supabase/migrations`.

---

<sub>© אופרי מור · Next.js · TypeScript · Tailwind CSS 4 · MapLibre · Supabase · Vercel</sub>

</div>
