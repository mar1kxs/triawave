import { useState } from "react";
import { SiteImage } from "./SiteImage";

/** Mount alternate artwork only when the card is interacted with. */
export function useHoverArtwork(mobileOnly = false) {
  const [requested, setRequested] = useState(false);
  const request = () => {
    if (!mobileOnly || window.matchMedia("(max-width: 700px)").matches) setRequested(true);
  };
  return { requested, handlers: { onPointerEnter: request, onPointerDown: request, onFocus: request } };
}

export function HoverArtwork({ src, className }: { src: string; className: string }) {
  const [ready, setReady] = useState(false);
  return <SiteImage src={src} className={className} alt="" aria-hidden="true"
    sizes="(max-width: 700px) 90vw, 45vw" decoding="async" data-artwork-ready={String(ready)}
    onLoad={() => setReady(true)} />;
}
