import type { Metadata } from "next";
import Link from "next/link";
import { Backpack } from "@/components/brand";

export const metadata: Metadata = { title: "העמוד לא נמצא" };

export default function NotFound() {
  return (
    <div className="mx-auto grid min-h-[80dvh] max-w-sm content-center justify-items-center px-6 text-center">
      <Backpack size={96} />
      <h1 className="mt-6 text-[2rem] leading-tight text-slate">אין כאן שביל</h1>
      <p className="mt-2 text-[16px] text-mute">העמוד הזה לא קיים, או שהמסלול הוסר.</p>
      <Link href="/trails" className="btn btn-primary mt-7 min-h-[52px] w-full">
        לכל המסלולים
      </Link>
      <Link href="/" className="btn mt-2.5 min-h-[52px] w-full bg-cream text-slate">
        למפה
      </Link>
    </div>
  );
}
