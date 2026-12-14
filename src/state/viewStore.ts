import { create } from "zustand";
import type { Point } from "../bindings/Point";
import { clampScale, stepZoom } from "../viewer/layout";

export type ZoomMode = "custom" | "fitWidth" | "fitPage";

type ViewState = {
  /** Effective scale (1 = 100%, 1pt = 1 CSS px). In fit modes the page view keeps it updated. */
  scale: number;
  zoomMode: ZoomMode;
  /** 0-based index of the current page. */
  currentPage: number;
  thumbnailsOpen: boolean;
  /**
   * Navigation request: the page view scrolls to `page` when `nonce` changes, with `at` (a
   * point in the page's user space, from a link, M17) at the top of the view. `kind` (M19):
   * a "jump" leaves the place it came from for Back; a "restore" is Back or Forward itself.
   */
  goTo: { page: number; at?: Point; kind?: "jump" | "restore"; nonce: number } | null;
  /** Point to keep in place on the next zoom (client coordinates), e.g. under the cursor. */
  zoomAnchor: { clientX: number; clientY: number } | null;

  setScale: (scale: number, anchor?: { clientX: number; clientY: number }) => void;
  zoomStep: (dir: 1 | -1, anchor?: { clientX: number; clientY: number }) => void;
  setZoomMode: (mode: ZoomMode) => void;
  /** Used by the page view to publish the computed fit scale. */
  setFitScale: (scale: number) => void;
  setCurrentPage: (page: number) => void;
  goToPage: (page: number, at?: Point) => void;
  /** Like `goToPage`, for links and the page number: Back returns to the place left (M19). */
  jumpToPage: (page: number, at?: Point) => void;
  /** Puts `at` back at the top left of the view (Back and Forward). */
  restorePlace: (page: number, at: Point) => void;
  toggleThumbnails: () => void;
  consumeAnchor: () => void;
};

const request = (s: ViewState, page: number, at?: Point, kind?: "jump" | "restore") => ({
  goTo: { page, at, kind, nonce: (s.goTo?.nonce ?? 0) + 1 },
});

export const useViewStore = create<ViewState>((set, get) => ({
  scale: 1,
  zoomMode: "fitWidth",
  currentPage: 0,
  thumbnailsOpen: true,
  goTo: null,
  zoomAnchor: null,

  setScale: (scale, anchor) => set({ scale: clampScale(scale), zoomMode: "custom", zoomAnchor: anchor ?? null }),
  zoomStep: (dir, anchor) => get().setScale(stepZoom(get().scale, dir), anchor),
  setZoomMode: (zoomMode) => set({ zoomMode, zoomAnchor: null }),
  setFitScale: (scale) => set({ scale: clampScale(scale) }),
  setCurrentPage: (currentPage) => {
    if (get().currentPage !== currentPage) set({ currentPage });
  },
  goToPage: (page, at) => set(request(get(), page, at)),
  jumpToPage: (page, at) => set(request(get(), page, at, "jump")),
  restorePlace: (page, at) => set(request(get(), page, at, "restore")),
  toggleThumbnails: () => set({ thumbnailsOpen: !get().thumbnailsOpen }),
  consumeAnchor: () => set({ zoomAnchor: null }),
}));
