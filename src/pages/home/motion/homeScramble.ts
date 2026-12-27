import { animateTextFrames } from "../../../lib/motion/textFrames";

const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/#+×—";

/** Decode text nodes without replacing React-owned children. */
export function scrambleText(element: HTMLElement, { duration = 900, delay = 0 } = {}) {
  const numbers = element.matches(".motion-number")
    ? [element]
    : Array.from(element.querySelectorAll<HTMLElement>(".motion-number"));
  numbers.forEach(number => number.dispatchEvent(new CustomEvent("triawave:decode-number", { detail: { duration, delay } })));

  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const nodes: Array<{ node: Text; chars: string[] }> = [];
  let current: Node | null;
  while ((current = walker.nextNode())) {
    const node = current as Text;
    if (node.parentElement?.closest(".motion-number, [aria-hidden=true]") || !node.data.trim()) continue;
    nodes.push({ node, chars: Array.from(node.data) });
  }
  const stopNumbers = () => numbers.forEach(number => number.dispatchEvent(new Event("triawave:cancel-number")));
  if (!nodes.length) return stopNumbers;
  const width = element.getBoundingClientRect().width;
  const previousMinWidth = element.style.minWidth;
  const previousDisplay = element.style.display;
  if (getComputedStyle(element).display === "inline") element.style.display = "inline-block";
  element.style.minWidth = `${width}px`;
  const write = (node: Text, value: string) => { if (node.data !== value) node.data = value; };
  let stopFrames: (() => void) | undefined;
  const finish = () => {
    stopFrames?.();
    nodes.forEach(({ node, chars }) => write(node, chars.join("")));
    element.style.minWidth = previousMinWidth;
    element.style.display = previousDisplay;
  };
  nodes.forEach(({ node, chars }) => write(node, chars.map(char => /\s/.test(char) || char === "/" ? char : "·").join("")));
  const timer = window.setTimeout(() => {
    const start = performance.now();
    stopFrames = animateTextFrames(now => {
      const progress = Math.min(1, (now - start) / duration);
      if (progress === 1) { finish(); return false; }
      nodes.forEach(({ node, chars }) => {
        const revealed = Math.floor(progress * chars.length * 1.15);
        write(node, chars.map((char, index) => {
          if (/\s/.test(char) || char === "/" || index < revealed) return char;
          return index > revealed + 6 ? "·" : GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
        }).join(""));
      });
      return true;
    });
  }, delay);
  return () => { window.clearTimeout(timer); finish(); stopNumbers(); };
}
