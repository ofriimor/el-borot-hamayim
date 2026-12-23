"use client";
import Link from "next/link";
import { useState } from "react";
import { downloadJournal, restoreJournal } from "@/lib/journalFile";
import { useAppState } from "@/lib/store";

/** What is kept, where, and how to take it or delete it. In plain words. */
export default function PrivacyPage() {
  const { activities } = useAppState();
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <div className="mx-auto max-w-2xl px-[var(--page-x)] pt-[calc(var(--safe-top)+1.25rem)] lg:px-8 lg:pt-8">
      <Link href="/profile" className="inline-flex min-h-[44px] items-center text-[14px] font-semibold text-slate">
        → הדרכון
      </Link>
      <h1 className="mt-1 text-[2rem] leading-none text-slate">מה אנחנו שומרים</h1>

      <div className="mt-6 grid gap-3 text-[15.5px] leading-relaxed text-ink">
        <Card title="בלי חשבון">היומן, התמונות והמיקום שלכם נשארים במכשיר. אין כאן פרסומות ואין מעקב.</Card>
        <Card title="עם חשבון">
          נשמרים האימייל, השם, תמונת הפרופיל וגיבוי של היומן שרק אתם יכולים לקרוא. מוצ׳ילרים, כלומר החברים שאישרתם באתר, ומי שאיתכם בחדר, רואים סיכום: מוצ׳ילות, ק״מ, מסלולים, אזורים והישגים, וגם טיולים שבחרתם לשתף. אפשר להסתיר הכול בהגדרות הפרופיל.
        </Card>
        <Card title="מיקום">משמש רק להצגת המקום שלכם על המפה ועל המסלול, בזמן שהמסך פתוח. הוא לא נשלח לאף אחד.</Card>
        <Card title="נעמי">השיחה עם נעמי, גם כשמקליטים, נשלחת ל־Gemini של Google כדי שתוכל לענות. אנחנו לא שומרים אותה: היא נשארת בלשונית הפתוחה ונמחקת כשסוגרים אותה. המיקום שלכם לא נשלח. כדי למנוע עומס נשמר ליום אחד סימן מוצפן של כתובת הרשת.</Card>
        <Card title="תמונות מהטיול">נשארות במכשיר, גם כשיש חשבון.</Card>
        <Card title="מפה ותמונות של מסלולים">נטענות מ־OpenFreeMap, מ־OpenStreetMap ומ־Wikimedia. כמו בכל אתר, הם רואים את כתובת הרשת שלכם. החשבונות נשמרים אצל Supabase והאתר מאוחסן אצל Vercel.</Card>
        <Card title="מחיקה">
          מחיקת החשבון נמצאת בתחתית{" "}
          <Link href="/social" className="link">
            הגדרות הפרופיל
          </Link>
          . היא מיידית, וכוללת את הגיבוי.
        </Card>
        <Card title="שאלות">
          אפשר לפתוח פנייה{" "}
          <a className="link" href="https://github.com/ofriimor/el-borot-hamayim/issues" target="_blank" rel="noreferrer">
            בעמוד הפרויקט ב־GitHub
          </a>
          . הפניות שם גלויות לכולם, אז בלי פרטים אישיים.
        </Card>
      </div>

      <section className="mt-3 rounded-[26px] tile-deep p-5" aria-labelledby="file-h">
        <h2 id="file-h" className="text-[1.25rem] text-cream">
          עותק של היומן
        </h2>
        <p className="mt-1 text-[14.5px] text-cream/85">קובץ אחד עם כל הטיולים, בלי התמונות.</p>
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <button className="btn min-h-[50px] bg-sky text-slate" disabled={!activities.length} onClick={downloadJournal}>
            הורדה
          </button>
          <label className="btn min-h-[50px] cursor-pointer bg-cream text-slate focus-within:ring-2 focus-within:ring-white">
            שחזור מקובץ
            <input
              type="file"
              accept="application/json,.json"
              className="sr-only"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f) return;
                const n = await restoreJournal(f).catch(() => null);
                setMsg(n == null ? "זה לא קובץ של היומן." : n === 0 ? "כל הטיולים בקובץ כבר כאן." : n === 1 ? "נוסף טיול אחד." : `נוספו ${n} טיולים.`);
              }}
            />
          </label>
        </div>
        {msg && (
          <p className="mt-3 text-center text-[14.5px] font-semibold text-cream" role="status">
            {msg}
          </p>
        )}
      </section>
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-[24px] bg-cream px-5 py-4">
      <h2 className="text-[1.1rem] text-slate">{title}</h2>
      <p className="mt-0.5">{children}</p>
    </section>
  );
}
