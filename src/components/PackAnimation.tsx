/* eslint-disable @next/next/no-img-element */
/**
 * The logo, animated: layers cut from the logo image itself (scripts/brand-layers.py), so the resting
 * frame is exactly the logo. The packed bag waits; the water bottle drops in and slides down behind the
 * pocket mesh; the bag gives under the weight; a few drops jump out and the ground ripples like water (~2.4 s).
 */
export default function PackAnimation({ size, delay = 0, className = "" }: { size: number; delay?: number; className?: string }) {
  return (
    <div className={`pa ${className}`} style={{ width: size, height: size, ["--pa-delay" as string]: `${delay}s` }} aria-hidden="true">
      <span className="pa-ripple" />
      <span className="pa-ripple" style={{ ["--d" as string]: ".22s" }} />
      <span className="pa-ripple" style={{ ["--d" as string]: ".44s" }} />
      <div className="pa-stack">
        <img src="/brand/layer-bag.png" alt="" draggable={false} />
        <img src="/brand/layer-mat.png" alt="" draggable={false} />
        <img src="/brand/layer-patch.png" alt="" className="pa-patch" draggable={false} />
        <img src="/brand/layer-bottle.png" alt="" className="pa-bottle" draggable={false} />
        <img src="/brand/layer-mesh.png" alt="" className="pa-mesh" draggable={false} />
        <span className="pa-drop" style={{ ["--x" as string]: "-160%" }} />
        <span className="pa-drop" style={{ ["--x" as string]: "40%", animationDelay: "calc(var(--t) + 1.1s)" }} />
        <span className="pa-drop" style={{ ["--x" as string]: "200%", width: "2.4%", animationDelay: "calc(var(--t) + 1.14s)" }} />
      </div>
    </div>
  );
}
