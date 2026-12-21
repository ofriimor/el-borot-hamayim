import { gradeText, levelOf, type Grade } from "@/lib/difficulty";

const TONE = ["#7E906A", "#C08A3E", "#D34C5B", "#7A2331"];

/** Four rising bars: how hard, at a glance and without relying on colour alone. */
export function DifficultyBars({ grade, light = false, className = "" }: { grade: Grade; light?: boolean; className?: string }) {
  const n = levelOf(grade.to);
  return (
    <svg viewBox="0 0 22 14" className={`h-3.5 w-[22px] shrink-0 ${className}`} aria-hidden="true">
      {[0, 1, 2, 3].map((i) => (
        <rect key={i} x={(3 - i) * 6} y={10 - i * 3} width="4" height={4 + i * 3} rx="1" fill={i < n ? (light ? "#fff" : TONE[n - 1]) : light ? "rgba(255,255,255,.35)" : "rgba(37,60,64,.16)"} />
      ))}
    </svg>
  );
}

export function DifficultyTag({ grade, light = false }: { grade: Grade; light?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <DifficultyBars grade={grade} light={light} />
      {gradeText(grade)}
    </span>
  );
}
