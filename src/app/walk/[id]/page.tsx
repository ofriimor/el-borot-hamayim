"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import WalkByColour from "@/components/WalkByColour";
import { useProgress, useTrailData } from "@/lib/data";
import { isLoop } from "@/lib/filters";
import { getGeo, loadGeometry, useGeoVersion } from "@/lib/geometry";
import { segmentGeoId, segmentTrail } from "@/lib/segmentTrail";
import { useAppState } from "@/lib/store";
import { trailMinutes } from "@/lib/trailFacts";
import { routeOf } from "@/lib/walk";

/** The walking companion. It covers the whole app, so nothing on screen competes with the mark you follow. */
export default function WalkPage() {
  const { id: trailId, seg } = useParams<{ id: string; seg?: string }>();
  const id = seg ? `${trailId}/${seg}` : trailId;
  const router = useRouter();
  const { data, error } = useTrailData();
  const { activities } = useAppState();
  const trails = useMemo(() => data?.trails ?? [], [data]);
  const progress = useProgress(trails, activities);
  const parent = seg ? trails.find((t) => t.id === trailId) : undefined;
  const part = parent?.segments.find((s) => String(s.n) === seg);
  const version = useGeoVersion();
  const trail = useMemo(() => {
    void version;
    return seg ? (parent && part ? segmentTrail(parent, part, getGeo(segmentGeoId(part))) : undefined) : trails.find((t) => t.id === id);
  }, [seg, parent, part, trails, id, version]);
  // The exact line of a segment; until it comes (or without a network) the light one is good enough to follow.
  useEffect(() => {
    if (part) loadGeometry(segmentGeoId(part));
  }, [part]);
  const [failed, setFailed] = useState(false);
  const geo = trail?.lazy && !trail.lines.length ? trail.osm?.id : undefined;
  useEffect(() => {
    if (geo != null) loadGeometry(geo).then((g) => setFailed(!g));
  }, [geo]);
  const route = useMemo(() => {
    if (!trail) return null;
    return routeOf(trail, isLoop(trail) === true, trailMinutes(trail) ?? 0);
  }, [trail]);
  const leave = () => (history.length > 1 ? router.back() : router.push(`/trails/${id}`));

  if (trail && route) return <WalkByColour trail={trail} parent={parent} trails={trails} route={route} completed={progress.completedSegments} onLeave={leave} />;
  const lost = error || failed || (data && (!trail || (trail.lines.length > 0 && !route)));
  return (
    <div className="fixed inset-0 z-modal grid place-items-center bg-cream px-8 text-center">
      {lost ? (
        <div>
          <h1 className="text-[1.6rem] text-slate">אין כאן קו ללכת לפיו</h1>
          <p className="mt-2 text-[15px] text-mute">בדקו את החיבור לרשת, או חזרו למסלול.</p>
          <Link href={`/trails/${id}`} className="btn btn-primary mt-6">
            למסלול
          </Link>
        </div>
      ) : (
        <span className="sr-only" role="status">
          טוען את המסלול
        </span>
      )}
    </div>
  );
}
