import { FACE_NORMALS, facesOf, svgNode, type CubeFaces, type Director } from "./illustration";
import type { MotionKit } from "./kit";

/** Keep the faces open for the entire hover, with a fixed hit area while they move. */
export function createCubeHover(kit: MotionKit, director: Director, part: SVGGElement, cube: CubeFaces, distance: number) {
  const bounds = facesOf(cube).map((face) => face.getBBox());
  const x = Math.min(...bounds.map((box) => box.x));
  const y = Math.min(...bounds.map((box) => box.y));
  const width = Math.max(...bounds.map((box) => box.x + box.width)) - x;
  const height = Math.max(...bounds.map((box) => box.y + box.height)) - y;
  const hit = svgNode("rect", {
    x, y, width, height,
    fill: "transparent", "pointer-events": "all", "aria-hidden": "true",
  });
  part.append(hit);
  kit.setStyle(part, "pointer-events", "auto");
  facesOf(cube).forEach((face) => kit.setStyle(face, "pointer-events", "none"));

  let hovered = false;
  let opening = false;
  let pulse = false;
  let animations: Animation[] = [];
  const clear = () => {
    animations.forEach((animation) => { animation.onfinish = null; animation.cancel(); });
    animations = [];
  };
  const move = (open: boolean) => {
    opening = open;
    if (!animations.length) {
      if (!open) return;
      const normals = [FACE_NORMALS.top, FACE_NORMALS.left, FACE_NORMALS.right];
      animations = facesOf(cube).map((face, index) => {
        const [x, y] = normals[index];
        const animation = face.animate([
          { transform: "translate(0px, 0px)" },
          { transform: `translate(${x * distance}px, ${y * distance}px)` },
        ], { duration: 420, easing: "cubic-bezier(0.16, 1, 0.3, 1)", fill: "both" });
        animation.pause();
        animation.currentTime = 0;
        return animation;
      });
      animations[0].onfinish = () => {
        if (opening && pulse && !hovered) { pulse = false; move(false); }
        else if (!opening) clear();
      };
    }
    if (!open && Number(animations[0].currentTime ?? 0) <= 0) { clear(); return; }
    animations.forEach((animation) => {
      animation.updatePlaybackRate(open ? 1 : -1);
      animation.play();
    });
  };
  director.hover(part, (inside) => {
    hovered = inside;
    pulse = false;
    move(inside);
  });
  kit.addCleanup(() => { clear(); hit.remove(); });
  return {
    pulse: () => {
      if (hovered || animations.length) return;
      pulse = true;
      move(true);
    },
  };
}
