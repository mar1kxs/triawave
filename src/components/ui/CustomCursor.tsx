import { useEffect, useRef } from "react";
import "./CustomCursor.css";

const INTERACTIVE_SELECTOR =
  "a, button, input, textarea, select, summary, [role='button'], [tabindex]:not([tabindex='-1']), [onclick], [data-cursor-hover]";

export default function CustomCursor() {
  const cursorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const cursor = cursorRef.current;
    if (!cursor) return;

    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let active = false;
    let visible = false;
    let frame = 0;
    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;

    const setVisibility = (next: boolean) => {
      visible = next;
      cursor.dataset.visible = String(next);
    };

    const animate = () => {
      frame = 0;
      currentX += (targetX - currentX) * 0.28;
      currentY += (targetY - currentY) * 0.28;
      if (Math.abs(targetX - currentX) < 0.15 && Math.abs(targetY - currentY) < 0.15) {
        currentX = targetX;
        currentY = targetY;
      } else {
        frame = window.requestAnimationFrame(animate);
      }
      cursor.style.transform = `translate3d(${currentX}px, ${currentY}px, 0) translate(-50%, -50%)`;
    };

    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(animate);
    };

    const onPointerMove = (event: PointerEvent) => {
      if (!active || event.pointerType !== "mouse") return;
      targetX = event.clientX;
      targetY = event.clientY;
      if (!visible) {
        currentX = targetX;
        currentY = targetY;
        cursor.style.transform = `translate3d(${currentX}px, ${currentY}px, 0) translate(-50%, -50%)`;
        setVisibility(true);
      }
      const target = document.elementFromPoint(event.clientX, event.clientY);
      cursor.dataset.hover = String(Boolean(target?.closest(INTERACTIVE_SELECTOR)));
      schedule();
    };

    const onPointerDown = (event: PointerEvent) => {
      if (active && event.pointerType === "mouse") cursor.dataset.pressed = "true";
    };
    const onPointerUp = () => { cursor.dataset.pressed = "false"; };
    const onPointerEnter = (event: PointerEvent) => onPointerMove(event);
    const onPointerLeave = () => {
      cursor.dataset.hover = "false";
      cursor.dataset.pressed = "false";
      setVisibility(false);
    };
    const onVisibilityChange = () => {
      if (document.hidden) onPointerLeave();
    };

    const sync = () => {
      const shouldBeActive = finePointer.matches && !reducedMotion.matches;
      if (active === shouldBeActive) return;
      active = shouldBeActive;
      document.documentElement.classList.toggle("custom-cursor-active", active);
      cursor.dataset.active = String(active);
      if (!active) {
        if (frame) window.cancelAnimationFrame(frame);
        frame = 0;
        onPointerLeave();
      }
    };

    sync();
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("pointerup", onPointerUp, { passive: true });
    window.addEventListener("pointercancel", onPointerUp, { passive: true });
    window.addEventListener("blur", onPointerLeave);
    document.documentElement.addEventListener("pointerenter", onPointerEnter);
    document.documentElement.addEventListener("pointerleave", onPointerLeave);
    document.addEventListener("visibilitychange", onVisibilityChange);
    finePointer.addEventListener("change", sync);
    reducedMotion.addEventListener("change", sync);

    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      document.documentElement.classList.remove("custom-cursor-active");
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      window.removeEventListener("blur", onPointerLeave);
      document.documentElement.removeEventListener("pointerenter", onPointerEnter);
      document.documentElement.removeEventListener("pointerleave", onPointerLeave);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      finePointer.removeEventListener("change", sync);
      reducedMotion.removeEventListener("change", sync);
    };
  }, []);

  return (
    <div ref={cursorRef} className="custom-cursor" aria-hidden="true" data-active="false" data-visible="false" data-hover="false" data-pressed="false">
      <span className="custom-cursor__square" />
    </div>
  );
}
