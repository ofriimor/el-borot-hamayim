/* eslint-disable @next/next/no-img-element */
/**
 * The logo, animated: three layers cut from the logo image itself (see scripts/brand-layers.py),
 * stacked so the resting state is exactly the logo. The bag springs up, the sleeping mat drops on
 * top, the bottle slides into its pocket, then the pack clicks and a shine passes over it (~3.2 s).
 */
export default function PackAnimation({ size, delay = 0, className = "" }: { size: number; delay?: number; className?: string }) {
  return (
    <div className={`pa ${className}`} style={{ width: size, height: size, ["--pa-delay" as string]: `${delay}s` }} aria-hidden="true">
      <div className="pa-stack">
        <img src="/brand/layer-bag.png" alt="" className="pa-bag" draggable={false} />
        <img src="/brand/layer-bottle.png" alt="" className="pa-bottle" draggable={false} />
        <img src="/brand/layer-mat.png" alt="" className="pa-mat" draggable={false} />
        <div className="pa-shine" />
      </div>
    </div>
  );
}
