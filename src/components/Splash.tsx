"use client";
import { useEffect, useState } from "react";

/**
 * Launch animation of the logo: the pack drops onto the ground, the sleeping mat rolls on top,
 * the water bottle drops into its side pocket and the straps buckle shut — then the exact
 * logo image settles in with the name. ~1.8 s, once per session, tap to skip, instant with reduced motion.
 */
export default function Splash({ onDone }: { onDone: () => void }) {
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t1 = setTimeout(() => setLeaving(true), reduce ? 0 : 1900);
    const t2 = setTimeout(onDone, reduce ? 120 : 2250);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [onDone]);

  return (
    <button
      type="button"
      aria-label="כניסה לאפליקציה"
      onClick={() => {
        setLeaving(true);
        setTimeout(onDone, 220);
      }}
      className="fixed inset-0 z-overlay flex flex-col items-center justify-center overflow-hidden"
      style={{
        background: "radial-gradient(120% 75% at 50% 35%, #E9F6FE 0%, #B3E3FD 70%)",
        transition: "opacity .35s ease, transform .35s ease",
        opacity: leaving ? 0 : 1,
        transform: leaving ? "scale(1.04)" : "none",
      }}
    >
      <div className="relative h-[190px] w-[190px]">
        <svg viewBox="223.5 217 824 824" className="pk-svg absolute inset-0 h-full w-full" aria-hidden="true">
          <defs>
            <clipPath id="pk-mesh">
              <path d="M742 740 H868 V880 C868 896 856 906 840 906 H770 C754 906 742 896 742 880 Z" />
            </clipPath>
          </defs>
          <g stroke="#0B2230" strokeWidth="15" strokeLinejoin="round" strokeLinecap="round">
{/* drawn to match the logo; the exact logo image fades in on top when the motion ends */}
<g className="pk-all">
  <g className="pk-body">
  <ellipse cx="598" cy="992" rx="326" ry="30" fill="#0B2230" stroke="none"/>
  <path d="M780 420 C900 430 970 540 985 700 L995 900 L920 910 L905 720 C895 610 850 530 770 515 Z" fill="#DF4E53"/>
  <path d="M905 728 L972 720 L976 760 L909 768 Z" fill="#FEEAC9"/>
  <path d="M912 770 L975 762 L992 912 L930 920 Z" fill="#FEEAC9"/>
  <path d="M930 850 C935 925 880 945 830 945" fill="none" strokeWidth="46"/>
  <path d="M930 850 C935 925 880 945 830 945" fill="none" stroke="#FEEAC9" strokeWidth="16"/>
  <path d="M352 665 H322 C298 665 284 682 284 706 V858 C284 884 300 900 326 900 H352 Z" fill="#DF4E53"/>
  <path d="M286 704 C286 680 298 665 322 665 H346 V718 H286 Z" fill="#FEEAC9"/>
  <path d="M470 388 H700 C800 388 838 440 840 540 L846 920 C846 962 822 984 784 984 H392 C352 984 328 962 330 920 L334 540 C336 440 372 388 470 388 Z" fill="#DF4E53"/>
  <path d="M338 598 C440 586 720 586 836 598" fill="none"/>
  <path d="M496 482 C530 478 570 478 604 482" fill="none" strokeWidth="12"/>
  <path d="M420 702 H648 C684 702 704 724 704 760 V984 H364 V760 C364 724 384 702 420 702 Z" fill="#DF4E53"/>
  <path d="M368 770 C460 760 610 760 700 770" fill="none"/>
  <path d="M550 816 H584" fill="none" strokeWidth="12"/>
  <path d="M412 784 L460 784 L436 992 L388 992 Z" fill="#FEEAC9"/>
  <path d="M590 784 L636 784 L662 996 L614 996 Z" fill="#FEEAC9"/>
  </g>
  <g className="pk-straps">
  <path d="M432 398 L478 398 L440 668 L392 668 Z" fill="#FEEAC9"/>
  <path d="M640 398 L686 398 L656 668 L606 668 Z" fill="#FEEAC9"/>
  <rect x="380" y="542" width="84" height="46" rx="9" fill="#FEEAC9"/>
  <rect x="592" y="542" width="84" height="46" rx="9" fill="#FEEAC9"/>
  </g>
  <g className="pk-bottle">
  <path d="M784 544 C784 538 790 534 796 534 H818 C826 534 830 538 830 544 V580 H784 Z" fill="#B88157"/>
  <path d="M772 580 H842 V598 C862 612 872 634 872 664 V728 H742 V664 C742 634 752 612 772 598 Z" fill="#FEEAC9"/>
  <path d="M766 630 C762 650 762 670 764 690" fill="none" stroke="#fff" strokeWidth="16"/>
  </g>
  <g className="pk-body">
  <path d="M726 720 H884 C884 720 884 740 882 930 C882 950 866 962 846 962 H764 C742 962 728 950 728 930 Z" fill="#DF4E53"/>
  <path d="M742 740 H868 V880 C868 896 856 906 840 906 H770 C754 906 742 896 742 880 Z" fill="#7F915D"/>
  
  <g strokeWidth="7" fill="none" clipPath="url(#pk-mesh)">
    <path d="M700 740 L900 940 M700 790 L900 990 M700 690 L900 890 M700 640 L900 840 M910 740 L710 940 M910 790 L710 990 M910 690 L710 890 M910 640 L710 840"/>
  </g>
  </g>
  <g className="pk-mat">
  <path d="M440 260 C560 250 720 245 840 244 C900 244 930 290 930 338 C930 390 900 430 845 432 C720 436 560 440 430 442 C375 442 350 400 350 352 C350 300 378 262 440 260 Z" fill="#8FA36B"/>
  <path d="M356 386 C374 420 400 430 440 430 C560 428 720 424 820 420 C870 418 900 400 914 380 C902 410 880 430 845 432 C720 436 560 440 430 442 C392 442 366 420 356 386 Z" fill="#6E8450" stroke="none"/>
  <ellipse cx="848" cy="338" rx="78" ry="92" fill="#8FA36B"/>
  <path d="M850 296 C880 298 896 324 890 348 C884 372 856 382 836 370 C818 360 818 332 836 324 C850 318 862 332 855 346" fill="none" strokeWidth="14"/>
  <path d="M466 257 C496 300 500 390 478 439 L524 437 C546 390 542 300 512 255 Z" fill="#FEEAC9"/>
  <path d="M664 250 C694 300 698 380 676 434 L722 433 C744 380 740 300 710 248 Z" fill="#FEEAC9"/>
  </g>
</g>
          </g>
        </svg>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/pack-512.png" alt="" className="pk-final absolute inset-0 h-full w-full" />
      </div>
      <span className="mt-3 font-display text-[2.2rem] leading-none text-ink" style={{ animation: "word-in .5s 1.15s cubic-bezier(.22,1,.36,1) both" }}>
        אל בורות המים
      </span>
      <span className="mt-2 text-[15px] font-medium text-ink/70" style={{ animation: "word-in .5s 1.3s cubic-bezier(.22,1,.36,1) both" }}>
        דרכון הטיולים של ישראל
      </span>
    </button>
  );
}
