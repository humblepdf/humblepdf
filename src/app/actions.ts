import { toast } from "sonner";
import { backend } from "../backend";
import type { PickedFile } from "../backend/types";
import { openFiles } from "../files/addFiles";
import { useDocumentStore } from "../state/documentStore";
import { restoredCount } from "../state/model";
import { usePasswordPrompt } from "../state/passwordPrompt";
import { errorMessage, strings } from "../i18n";

/** Opens the files (name order, passwords, errors) and appends them to the document. */
export async function addFiles(files: PickedFile[]): Promise<number> {
  const opened = await openFiles(files, {
    backend,
    promptPassword: (name, wrong) => usePasswordPrompt.getState().request(name, wrong),
    passwordAccepted: () => usePasswordPrompt.getState().close(),
    notifyError: (name, code) => {
      usePasswordPrompt.getState().close();
      toast.error(strings().addFailed(name), { description: errorMessage(code) });
    },
  });
  if (opened.length) {
    useDocumentStore.getState().addOpened(opened);
    const restored = restoredCount(opened);
    if (restored) toast.info(strings().restored(restored));
  }
  return opened.length;
}

/**
 * Files from a second launch (D46): an empty window opens them; a window with pages leaves its
 * document alone and opens them together in a new window, like other viewers open a new tab.
 */
export async function openIncoming(files: PickedFile[]): Promise<void> {
  if (!files.length) return;
  if (!useDocumentStore.getState().doc.pages.length) {
    await addFiles(files);
    return;
  }
  await backend.openWindow(files.map((f) => f.path));
}

export async function pickAndAddFiles(): Promise<void> {
  const files = await backend.pickFiles();
  if (files?.length) await addFiles(files);
}
