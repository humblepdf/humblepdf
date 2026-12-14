// Back and forward through the places left by a jump (M19, SPEC 6.2, D54). Pure functions;
// the page view supplies the place on screen.
import type { Point } from "../bindings/Point";

/** A place in the document: the page itself (not its number) and the point at the top of the view. */
export type Place = { pageId: string; at: Point };
export type NavHistory = { back: Place[]; forward: Place[] };
export type NavDirection = "back" | "forward";

export const NAV_LIMIT = 50;
export const EMPTY_HISTORY: NavHistory = { back: [], forward: [] };

/** A jump away from `here`: Back returns there, and there is nothing to go forward to. */
export function recordJump(h: NavHistory, here: Place): NavHistory {
  return { back: [...h.back, here].slice(-NAV_LIMIT), forward: [] };
}

/** Whether a step in `dir` has a page to go to (`exists`: the page is in the document now). */
export function canStep(h: NavHistory, dir: NavDirection, exists: (pageId: string) => boolean): boolean {
  return h[dir].some((p) => exists(p.pageId));
}

/**
 * One step from `here`. Places on deleted pages are skipped and dropped; null when nothing is
 * left to go to (the history is then kept, as Undo may bring the pages back).
 */
export function step(
  h: NavHistory,
  dir: NavDirection,
  here: Place | null,
  exists: (pageId: string) => boolean,
): { history: NavHistory; to: Place } | null {
  const from = [...h[dir]];
  let to = from.pop();
  while (to && !exists(to.pageId)) to = from.pop();
  if (!to) return null;
  const other = dir === "back" ? "forward" : "back";
  const rest = here ? [...h[other], here].slice(-NAV_LIMIT) : h[other];
  return { history: dir === "back" ? { back: from, forward: rest } : { back: rest, forward: from }, to };
}
