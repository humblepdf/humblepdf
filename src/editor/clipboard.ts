// Copy and paste of page objects within the app (SPEC 6.4, D35). Pure functions: the copied
// object keeps the page it came from, and pasting places a copy on a target page.
import type { Page } from "../bindings/Page";
import type { PageObject } from "../bindings/PageObject";
import type { Rotation } from "../bindings/Rotation";
import { deltaToUser, displayRotation, viewportTransform } from "../coords";
import { keepInside, moveObject, objectBounds } from "./geometry";

/** Step of a paste away from an object already at its place, right and down on screen (pt). */
export const PASTE_OFFSET = 10;

export type Copied = {
  object: PageObject;
  /** Page the object was copied from, and its display rotation then. */
  pageId: string;
  rotation: Rotation;
  box: Page["box"];
};

export function copyOf(page: Page, object: PageObject): Copied {
  return {
    object: structuredClone(object),
    pageId: page.id,
    rotation: displayRotation(page.baseRotation, page.userRotation),
    box: page.box,
  };
}

const turn = (r: Rotation, by: number) => ((((r + by) % 360) + 360) % 360) as Rotation;

/** The copied object at its place on `target`, before any step aside. */
function placed(copied: Copied, target: Page, id: string): PageObject {
  const dx = target.box.x0 - copied.box.x0;
  const dy = target.box.y0 - copied.box.y0;
  const free = { x0: -Infinity, y0: -Infinity, x1: Infinity, y1: Infinity };
  const o = moveObject({ ...structuredClone(copied.object), id }, dx, dy, free);
  const by = displayRotation(target.baseRotation, target.userRotation) - copied.rotation;
  if (by % 360 === 0) return o;
  if (o.type === "text") return { ...o, rotation: turn(o.rotation, by) };
  if (o.type === "signature") {
    // The rect is the box after rotation: a quarter turn swaps its sides.
    const r = o.rect;
    const quarter = Math.abs(by) % 180 === 90;
    const cx = (r.x0 + r.x1) / 2;
    const cy = (r.y0 + r.y1) / 2;
    const hw = (quarter ? r.y1 - r.y0 : r.x1 - r.x0) / 2;
    const hh = (quarter ? r.x1 - r.x0 : r.y1 - r.y0) / 2;
    return { ...o, rotation: turn(o.rotation, by), rect: { x0: cx - hw, y0: cy - hh, x1: cx + hw, y1: cy + hh } };
  }
  return o;
}

/** Whether the bounds of two objects differ by at most `tol` on every side. */
function samePlace(a: PageObject, b: PageObject, tol = 0): boolean {
  const p = objectBounds(a);
  const q = objectBounds(b);
  return !!p && !!q && (["x0", "y0", "x1", "y1"] as const).every((k) => Math.abs(p[k] - q[k]) <= tol);
}

/**
 * The copy to add to `target` (D35, D58). It keeps its place relative to the page box; text
 * and signatures turn with the difference in display rotation so they look the same on
 * screen. Where such an object already lies there, the original or an earlier paste, it
 * steps right and down on screen until it can be seen on its own, or left and up when the
 * page ends first. The result stays inside the page.
 */
export function pasted(copied: Copied, target: Page, id: string): PageObject {
  const base = placed(copied, target, id);
  const t = viewportTransform(target.box, displayRotation(target.baseRotation, target.userRotation), 1);
  for (const dir of [1, -1]) {
    let last: PageObject | null = null;
    for (let n = 0; ; n++) {
      const d = deltaToUser(t, dir * PASTE_OFFSET * n, dir * PASTE_OFFSET * n);
      const o = moveObject(base, d.x, d.y, target.box);
      // Stopped by the page corner: no further place this way.
      if (last && samePlace(last, o)) break;
      // Closer than half a step, two objects of one type look like one.
      if (!target.objects.some((other) => other.type === o.type && samePlace(other, o, PASTE_OFFSET / 2))) return o;
      last = o;
    }
  }
  return keepInside(base, target.box);
}
