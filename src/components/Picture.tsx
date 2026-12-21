"use client";
import { useEffect, useRef, useState } from "react";
import type { Photo } from "@/lib/types";

/** Files this visit has already shown. They are drawn in the first frame, with no placeholder and no fade. */
const seen = new Set<string>();

/**
 * A photo that never blinks. The light version is under the sharp one, so a page that opens from a card
 * starts with the picture that is already on screen and sharpens when the large file arrives.
 */
export default function Picture({ photo, alt, sharp = true, eager = false, onError }: { photo: Photo; alt: string; sharp?: boolean; eager?: boolean; onError?: () => void }) {
  const small = photo.small ?? photo.url;
  return (
    <>
      <Layer key={small} src={small} alt={alt} eager={eager} onError={onError} />
      {sharp && photo.url !== small && <Layer key={photo.url} src={photo.url} alt="" eager={eager} />}
    </>
  );
}

function Layer({ src, alt, eager, onError }: { src: string; alt: string; eager: boolean; onError?: () => void }) {
  const known = seen.has(src);
  const [on, setOn] = useState(known);
  const ref = useRef<HTMLImageElement>(null);
  const show = () => {
    seen.add(src);
    setOn(true);
  };
  useEffect(() => {
    if (ref.current?.complete && ref.current.naturalWidth) show(); // loaded before React attached
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={ref}
      src={src}
      alt={alt}
      loading={known || eager ? "eager" : "lazy"}
      decoding={known ? "sync" : "async"}
      onLoad={show}
      onError={onError}
      className={`absolute inset-0 h-full w-full object-cover ${known ? "" : "transition-opacity duration-300"} ${on ? "opacity-100" : "opacity-0"}`}
    />
  );
}
