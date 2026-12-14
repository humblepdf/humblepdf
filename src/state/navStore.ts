// Back and forward (M19, D54): the places left by links and by the page number. View state
// only: nothing here touches the document or its Undo history.
import { create } from "zustand";
import { canStep, EMPTY_HISTORY, recordJump, step, type NavDirection, type NavHistory, type Place } from "../viewer/navHistory";
import { useDocumentStore } from "./documentStore";
import { useViewStore } from "./viewStore";

type NavState = {
  history: NavHistory;
  record: (here: Place) => void;
  clear: () => void;
};

export const useNavStore = create<NavState>((set) => ({
  history: EMPTY_HISTORY,
  record: (here) => set((s) => ({ history: recordJump(s.history, here) })),
  clear: () => set({ history: EMPTY_HISTORY }),
}));

/** Reads the place on screen; set by the page view while it is mounted. */
let readPlace: () => Place | null = () => null;
export function setPlaceReader(read: (() => Place | null) | null): void {
  readPlace = read ?? (() => null);
}

/** Goes one step back or forward; false when there is nowhere to go. */
export function navigate(dir: NavDirection): boolean {
  const pages = useDocumentStore.getState().doc.pages;
  const r = step(useNavStore.getState().history, dir, readPlace(), (id) => pages.some((p) => p.id === id));
  if (!r) return false;
  useNavStore.setState({ history: r.history });
  useViewStore.getState().restorePlace(
    pages.findIndex((p) => p.id === r.to.pageId),
    r.to.at,
  );
  return true;
}

export function useCanNavigate(dir: NavDirection): boolean {
  const history = useNavStore((s) => s.history);
  return useDocumentStore((s) => canStep(history, dir, (id) => s.doc.pages.some((p) => p.id === id)));
}
