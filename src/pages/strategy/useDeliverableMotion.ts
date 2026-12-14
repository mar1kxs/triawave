import { useEffect, useRef } from "react";
import { isMotionDisabled } from "../../lib/motion/preferences";
import { subscribeToScrollUpdates } from "../../lib/motion/smoothScroll";

export function useDeliverableMotion() {
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const cards = Array.from(root.querySelectorAll<HTMLElement>(".strategy-deliverable"));
    const cubes = cards.map((card) => Array.from(card.querySelectorAll<HTMLElement>(".strategy-cube-anchor")));
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let needsMeasure = true;
    let enabled = false;
    let starts: number[] = [];
    let heights: number[] = [];
    let artStarts: number[] = [];
    let artHeights: number[] = [];
    let scaleStarts: number[] = [];
    let scaleEnds: number[] = [];
    let artRangeStarts: number[] = [];
    let artRangeEnds: number[] = [];
    let cubeOrders: number[][] = [];
    let activeStart = Number.POSITIVE_INFINITY;
    let activeEnd = Number.NEGATIVE_INFINITY;
    let lastZone = Number.NaN;
    let lastScrollY = Number.NaN;
    let pinTop = 0;
    let step = 0;
    let renderedScales: string[] = [];
    let renderedCubeOpen: string[][] = cubes.map(() => []);
    let renderedCubeFrame: string[][] = cubes.map(() => []);
    const clear = () => {
      delete root.dataset.stack;
      cards.forEach((card) => {
        card.style.removeProperty("--stack-top");
        card.style.removeProperty("--stack-scale");
      });
      cubes.flat().forEach((cube) => {
        ["--cube-open", "--cube-frame"].forEach((property) => cube.style.removeProperty(property));
      });
      renderedScales = [];
      renderedCubeOpen = cubes.map(() => []);
      renderedCubeFrame = cubes.map(() => []);
      lastZone = Number.NaN;
      lastScrollY = Number.NaN;
    };
    const measure = () => {
      clear();
      enabled = !isMotionDisabled();
      if (!enabled) return;
      step = window.innerWidth <= 700 ? 8 : 14;
      const cardRects = cards.map((card) => card.getBoundingClientRect());
      heights = cardRects.map((rect) => rect.height);
      starts = cardRects.map((rect) => rect.top + window.scrollY);
      const artRects = cards.map((card) => card.querySelector(".strategy-card-art")!.getBoundingClientRect());
      artStarts = artRects.map((rect) => rect.top + window.scrollY);
      artHeights = artRects.map((rect) => rect.height);
      const headerHeight = document.querySelector(".site-header")?.getBoundingClientRect().height ?? 0;
      // Tall cards scroll fully into view before pinning, including on short phones.
      pinTop = Math.min(headerHeight + 24, window.innerHeight - Math.max(...heights) - step * (cards.length - 1) - 24);
      scaleStarts = cards.map((_, index) => {
        const next = starts[index + 1];
        return next === undefined ? Number.POSITIVE_INFINITY : next - pinTop - (index + 1) * step - heights[index];
      });
      scaleEnds = cards.map((_, index) => {
        const next = starts[index + 1];
        return next === undefined ? Number.POSITIVE_INFINITY : next - pinTop - (index + 1) * step;
      });
      const viewportHeight = window.innerHeight;
      artRangeStarts = artStarts.map((start) => start - viewportHeight * 0.85);
      artRangeEnds = artRangeStarts.map((start, index) => start + viewportHeight * 0.7 + artHeights[index] * 0.35);
      cubeOrders = cubes.map((faces, index) => faces.map((_, faceIndex) => index % 2 ? 2 - faceIndex : faceIndex));
      activeStart = Math.min(...scaleStarts, ...artRangeStarts);
      activeEnd = Math.max(...scaleEnds.filter(Number.isFinite), ...artRangeEnds);
      cards.forEach((card, index) => card.style.setProperty("--stack-top", `${pinTop + index * step}px`));
      root.dataset.stack = "true";
    };
    const writeScale = (index: number, value: string) => {
      if (renderedScales[index] === value) return;
      cards[index].style.setProperty("--stack-scale", value);
      renderedScales[index] = value;
    };
    const writeCubeRest = (index: number) => {
      for (let cubeIndex = 0; cubeIndex < cubes[index].length; cubeIndex += 1) {
        if (renderedCubeOpen[index][cubeIndex] !== "0px") {
          cubes[index][cubeIndex].style.setProperty("--cube-open", "0px");
          renderedCubeOpen[index][cubeIndex] = "0px";
        }
        if (renderedCubeFrame[index][cubeIndex] !== "0") {
          cubes[index][cubeIndex].style.setProperty("--cube-frame", "0");
          renderedCubeFrame[index][cubeIndex] = "0";
        }
      }
    };
    const render = () => {
      frame = 0;
      if (needsMeasure) { measure(); needsMeasure = false; }
      if (!enabled) return;
      const scrollY = window.scrollY;
      if (scrollY === lastScrollY) return;
      lastScrollY = scrollY;
      const zone = scrollY < activeStart ? -1 : scrollY > activeEnd ? 1 : 0;
      if (zone !== 0) {
        if (zone === lastZone) return;
        for (let index = 0; index < cards.length; index += 1) {
          writeScale(index, zone < 0 || !Number.isFinite(scaleEnds[index]) ? "1" : "0.955");
          writeCubeRest(index);
        }
        lastZone = zone;
        return;
      }
      lastZone = 0;
      for (let index = 0; index < cards.length; index += 1) {
        const next = starts[index + 1];
        if (scrollY < scaleStarts[index]) {
          writeScale(index, "1");
        } else if (scrollY >= scaleEnds[index] || next === undefined) {
          writeScale(index, next === undefined ? "1" : "0.955");
        } else {
          const distance = next - scrollY - (pinTop + (index + 1) * step);
          const progress = Math.min(1, Math.max(0, 1 - distance / heights[index]));
          const eased = progress * progress * (3 - 2 * progress);
          writeScale(index, `${1 - eased * 0.045}`);
        }
        // Exploded-view assembly: the three faces reveal an inner frame, then reunite.
        if (scrollY <= artRangeStarts[index] || scrollY >= artRangeEnds[index]) {
          writeCubeRest(index);
          continue;
        }
        const travel = Math.min(1, Math.max(0, (scrollY + window.innerHeight * 0.85 - artStarts[index]) / (window.innerHeight * 0.7 + artHeights[index] * 0.35)));
        for (let cubeIndex = 0; cubeIndex < cubes[index].length; cubeIndex += 1) {
          const order = cubeOrders[index][cubeIndex];
          const phase = Math.min(1, Math.max(0, (travel - order * 0.18) / 0.58));
          const pulse = Math.sin(phase * Math.PI) ** 2;
          const open = `${pulse * 22}px`;
          const cubeFrame = `${pulse * 0.4}`;
          if (renderedCubeOpen[index][cubeIndex] !== open) {
            cubes[index][cubeIndex].style.setProperty("--cube-open", open);
            renderedCubeOpen[index][cubeIndex] = open;
          }
          if (renderedCubeFrame[index][cubeIndex] !== cubeFrame) {
            cubes[index][cubeIndex].style.setProperty("--cube-frame", cubeFrame);
            renderedCubeFrame[index][cubeIndex] = cubeFrame;
          }
        }
      }
    };
    const schedule = () => { if (!frame) frame = window.requestAnimationFrame(render); };
    const onScroll = () => {
      if (needsMeasure) { schedule(); return; }
      if (frame) window.cancelAnimationFrame(frame);
      frame = 0;
      render();
    };
    const unsubscribeScroll = subscribeToScrollUpdates(onScroll);
    const resize = () => { needsMeasure = true; schedule(); };
    const observer = new ResizeObserver(resize);
    cards.forEach((card) => observer.observe(card));
    window.addEventListener("resize", resize);
    preference.addEventListener("change", resize);
    schedule();
    return () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
      unsubscribeScroll();
      window.removeEventListener("resize", resize);
      preference.removeEventListener("change", resize);
      clear();
    };
  }, []);
  return rootRef;
}
