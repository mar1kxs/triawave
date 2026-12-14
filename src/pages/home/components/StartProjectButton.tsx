import { DiagonalArrow } from "../../../components/ui/DiagonalArrow";
import { SITE } from "../../../config/site";
import type { PointerEvent } from "react";
import { useEffect, useRef } from "react";
import { isMotionDisabled } from "../../../lib/motion/preferences";
import { AppLink } from "../../../components/ui/AppLink";
import "./StartProjectButton.css";

export function StartProjectButton() {
  const targetRef = useRef<HTMLSpanElement>(null);
  const frameRef = useRef(0);
  const pointerRef = useRef({ x: 0, y: 0 });

  const followPointer = (event: PointerEvent<HTMLSpanElement>) => {
    if (isMotionDisabled() || event.pointerType !== "mouse" || !window.matchMedia("(min-width: 901px) and (hover: hover) and (pointer: fine)").matches) return;
    pointerRef.current = { x: event.clientX, y: event.clientY };
    if (frameRef.current) return;

    frameRef.current = window.requestAnimationFrame(() => {
      frameRef.current = 0;
      const target = targetRef.current;
      if (!target) return;
      // Coalesce high-rate pointer events and perform the geometry read before this frame's style writes.
      const bounds = target.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      const { x: pointerX, y: pointerY } = pointerRef.current;
      const x = Math.max(-1, Math.min(1, (pointerX - bounds.left) / bounds.width * 2 - 1));
      const y = Math.max(-1, Math.min(1, (pointerY - bounds.top) / bounds.height * 2 - 1));
      target.style.setProperty("--magnet-x", `${x * 6}px`);
      target.style.setProperty("--magnet-y", `${y * 4}px`);
    });
  };

  const resetPosition = () => {
    if (frameRef.current) window.cancelAnimationFrame(frameRef.current);
    frameRef.current = 0;
    targetRef.current?.style.removeProperty("--magnet-x");
    targetRef.current?.style.removeProperty("--magnet-y");
  };

  useEffect(() => () => {
    if (frameRef.current) window.cancelAnimationFrame(frameRef.current);
  }, []);

  return (
    <span
      ref={targetRef}
      className="start-project-button"
      onPointerMove={followPointer}
      onPointerLeave={resetPosition}
      onPointerCancel={resetPosition}
      onBlur={resetPosition}
    >
      <AppLink href={SITE.contactUrl} className="button start-project-button__link">Start a project <span aria-hidden="true"><DiagonalArrow /></span></AppLink>
    </span>
  );
}
