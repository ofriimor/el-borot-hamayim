"use client";
import { useEffect, useMemo, useState } from "react";
import { useProgress, useTrailData } from "@/lib/data";
import { usePathname, useRouter } from "next/navigation";
import { useSession } from "@/lib/social";
import { useAppState } from "@/lib/store";
import { publishStats, syncJournal } from "@/lib/sync";

/** Runs quietly for signed-in people: keeps the private backup and the totals friends see up to date. */
export default function Sync() {
  const { user, recovery, badLink } = useSession();
  const router = useRouter();
  const path = usePathname();
  // An emailed link may open on any page; choosing a password (or asking for a new link) happens in one place.
  const link = recovery || badLink;
  useEffect(() => {
    if (link && path !== "/social") router.replace("/social");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [link]);
  return user ? <Running userId={user.id} /> : null;
}

function Running({ userId }: { userId: string }) {
  const { data } = useTrailData();
  const { activities, deleted } = useAppState();
  const trails = useMemo(() => data?.trails ?? [], [data]);
  const p = useProgress(trails, activities);
  // Totals are published only after the first merge, so a new device never publishes zeros.
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    const go = () => syncJournal(userId).then((ok) => alive && ok && setReady(true)).catch(() => {});
    const id = setTimeout(go, ready ? 1500 : 0);
    window.addEventListener("online", go);
    return () => {
      alive = false;
      clearTimeout(id);
      window.removeEventListener("online", go);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, activities, deleted]);

  const totals = `${p.totalPoints}|${p.completedSegments.size}|${p.completedKm.toFixed(1)}`;
  useEffect(() => {
    if (!ready || !trails.length) return;
    const id = setTimeout(() => publishStats(trails, activities, p).catch(() => {}), 800);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, trails.length, totals]);
  return null;
}
