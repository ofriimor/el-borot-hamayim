<div align="center" dir="rtl">

<img src="docs/brand/app-icon.png" width="104" alt="אל בורות המים" />

# אל בורות המים

**דרכון הטיולים של ישראל**

השבילים המסומנים בארץ על מפה אחת. מסמנים מה הלכתם, אוספים מוצ׳ילות, ומשווים עם חברים.

[**פתיחת האפליקציה**](https://el-borot-hamayim.vercel.app)

<img src="docs/screens/splash.png" width="200" alt="מסך הפתיחה" /> <img src="docs/screens/climb.png" width="200" alt="פרופיל הגובה בעמוד מסלול" /> <img src="docs/screens/passport.png" width="200" alt="הדרכון" /> <img src="docs/screens/friend.png" width="200" alt="דרכון של חבר" />

</div>

<div dir="rtl">

## מה יש בפנים

| | |
|---|---|
| **המפה** | כ־300 מסלולים מסומנים, מקטעי שבילים ארוכים, שנצבעים לפי מה שהלכתם. |
| **עמוד מסלול** | אורך, סך העלייה, זמן ודרגת קושי, פרופיל גובה שאפשר להחליק עליו, וניווט לנקודת ההתחלה. |
| **היומן** | ציר זמן של הטיולים, וכרטיס מוכן לסטורי, לפוסט או לריבוע. |
| **הדרכון** | מוצ׳ילות, ק״מ, אזורים ושישה הישגים. |
| **חברים** | קישור הזמנה אחד, והדרכון של כל אחד: כמה מוצ׳ילות אסף, כמה ק״מ הלך ובאילו אזורים. |

אפליקציית ווב (PWA) בעברית. מותקנת למסך הבית, ומה שכבר נפתח בה זמין גם בלי רשת.

## איך זה עובד

```mermaid
flowchart RL
  OSM[(OpenStreetMap)] -->|ingest.mjs בזמן build| DATA[מסלולים, מקטעים<br/>וגבהים]
  DEM[(מודל גבהים)] --> DATA
  WC[(Wikimedia Commons)] -->|geo-photos.mjs| DATA
  DATA --> APP[Next.js 15 · React 19<br/>Vercel]
  TILES[(OpenFreeMap)] --> APP
  APP <--> LOCAL[(המכשיר<br/>יומן · תמונות · GPS)]
  APP <--> SB[(Supabase<br/>Auth · Postgres RLS · Storage)]
```

| שכבה | מה ואיך |
|---|---|
| **נתוני מסלולים** | `scripts/ingest.mjs` רץ לפני כל build ושולף מ־OpenStreetMap את מסלולי ההליכה המסומנים בישראל. כפילויות, שברים ושבילי אופניים מסוננים. אם המקור לא זמין, נעשה שימוש בעותק השמור ב־`data/snapshot`. |
| **עלייה וגובה** | דגימת גבהים לאורך כל קו, וסיכום העלייה לכל מקטע ולכל השביל. נתון רשמי, כשיש כזה, גובר על החישוב. |
| **מפה** | MapLibre GL עם אריחי וקטור של OpenFreeMap. ללא WebGL נטען Leaflet. |
| **היומן** | נשמר קודם כול במכשיר. למי שמחובר נשמר גם גיבוי פרטי שרק הוא יכול לקרוא. תמונות ומסלולי GPS לא עולים לשרת. |
| **חברתי** | Supabase. כניסה עם אימייל, ועם קוד ב־SMS ברגע שמחברים ספק הודעות. חברים רואים סיכומים בלבד. |
| **אבטחה** | Row Level Security והרשאות מצומצמות בכל טבלה אישית, ו־Content Security Policy באתר. |

### דרגות קושי

דרגה רשמית גוברת תמיד. בלעדיה מחושב מאמץ: **ק״מ + (מטרי עלייה ÷ 100)**.

| קל | בינוני | קשה | למיטיבי לכת |
|:---:|:---:|:---:|:---:|
| עד 8 | 8–16 | 16–25 | 25 ומעלה |

הדרגה מודדת מאמץ בלבד. היא לא מביאה בחשבון מצוקים, סולמות, מים או חום, ואינה תחליף לבדיקת תנאי השטח לפני היציאה.

### מוצ׳ילות

(ק״מ × 5 + שעות × 6 + מטרי עלייה ÷ 50) × מקדם קושי. נספרות פעם אחת לכל מקטע.

## הרצה מקומית

```bash
npm install
cp .env.example .env.local   # פרטי Supabase, לא חובה
npm run ingest               # נתוני המסלולים
npm run dev
```

| פקודה | |
|---|---|
| `npm test` | בדיקות (Vitest) |
| `npm run typecheck` · `npm run lint` | בדיקת טיפוסים וסגנון |
| `npm run build` | בניית production, כולל משיכת הנתונים |

כל push ל־`main` נבדק ב־GitHub Actions ונפרס אוטומטית ב־Vercel.

## מסמכים

[ארכיטקטורה](docs/architecture.md) · [מותג, גופן ותנועה](docs/brand.md) · [מקורות הנתונים](docs/data-sources.md) · [התחברות וחברים](docs/social-setup.md)

## מקורות ורישיונות

מסלולים © תורמי [OpenStreetMap](https://www.openstreetmap.org/copyright) (ODbL) · מפה [OpenFreeMap](https://openfreemap.org) / OpenMapTiles · תמונות [Wikimedia Commons](https://commons.wikimedia.org) ברישיונות פתוחים · תיאורים מוויקיפדיה (CC BY-SA) · ספרות [Montserrat](https://github.com/JulietaUla/Montserrat) (SIL OFL). הקרדיט לכל צילום מופיע ב[עמוד הקרדיטים](https://el-borot-hamayim.vercel.app/credits).

תודה ל־Rani Giterman על חלוקת שביל הגולן למקטעים ועל רעיון פרופיל הגובה ([#1](https://github.com/ofriimor/el-borot-hamayim/pull/1)).

---

<sub>© אופרי מור</sub>

</div>
