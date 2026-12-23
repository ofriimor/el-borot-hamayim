import Link from "next/link";

/** A page of plain words: a title and short cards. */
export function PlainPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-2xl px-[var(--page-x)] pt-[calc(var(--safe-top)+1.25rem)] lg:px-8 lg:pt-8">
      <Link href="/profile" className="inline-flex min-h-[44px] items-center text-[14px] font-semibold text-slate">
        → הדרכון
      </Link>
      <h1 className="mt-1 text-[2rem] leading-none text-slate">{title}</h1>
      <div className="mt-6 grid gap-3 text-[15.5px] leading-relaxed text-ink">{children}</div>
    </div>
  );
}

export function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-[24px] bg-cream px-5 py-4">
      <h2 className="text-[1.1rem] text-slate">{title}</h2>
      <p className="mt-0.5">{children}</p>
    </section>
  );
}
