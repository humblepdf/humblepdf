import { describe, expect, it } from "vitest";
import { canStep, EMPTY_HISTORY, NAV_LIMIT, recordJump, step, type Place } from "./navHistory";

const place = (pageId: string, y = 0): Place => ({ pageId, at: { x: 0, y } });
const all = () => true;

describe("navigation history", () => {
  it("goes back to the place left by a jump, and forward again", () => {
    const h = recordJump(EMPTY_HISTORY, place("a", 10));
    const back = step(h, "back", place("c", 30), all)!;
    expect(back.to).toEqual(place("a", 10));
    expect(canStep(back.history, "back", all)).toBe(false);
    const forward = step(back.history, "forward", place("a", 12), all)!;
    expect(forward.to).toEqual(place("c", 30));
    expect(forward.history).toEqual({ back: [place("a", 12)], forward: [] });
  });

  it("a new jump after going back clears the forward places", () => {
    const back = step(recordJump(EMPTY_HISTORY, place("a")), "back", place("b"), all)!;
    expect(canStep(back.history, "forward", all)).toBe(true);
    expect(recordJump(back.history, place("a"))).toEqual({ back: [place("a")], forward: [] });
  });

  it("skips places on deleted pages", () => {
    const h = recordJump(recordJump(EMPTY_HISTORY, place("a")), place("gone"));
    const r = step(h, "back", place("c"), (id) => id !== "gone")!;
    expect(r.to).toEqual(place("a"));
    expect(r.history.back).toEqual([]);
  });

  it("does nothing when there is nowhere to go", () => {
    expect(step(EMPTY_HISTORY, "back", place("a"), all)).toBeNull();
    const h = recordJump(EMPTY_HISTORY, place("gone"));
    expect(canStep(h, "back", () => false)).toBe(false);
    expect(step(h, "back", place("a"), () => false)).toBeNull();
  });

  it(`keeps the last ${NAV_LIMIT} places`, () => {
    let h = EMPTY_HISTORY;
    for (let i = 0; i < NAV_LIMIT + 5; i++) h = recordJump(h, place(`p${i}`));
    expect(h.back).toHaveLength(NAV_LIMIT);
    expect(h.back[0].pageId).toBe("p5");
  });
});
