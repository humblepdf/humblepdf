// Window title (D57): the document's name, a mark for unsaved changes and the app name, like
// other Windows editors ("*report.pdf - HumblePDF"). The taskbar and Alt+Tab show it too.
import type { Document } from "../bindings/Document";
import type { Strings } from "../i18n";
import { isDirty } from "../state/documentStore";
import { baseName, type SourceMeta } from "../state/model";

export type TitleInput = {
  doc: Document;
  savedDoc: Document;
  sources: Record<string, SourceMeta>;
  savePath: string | null;
};

/**
 * Name of the document: the file it was last saved to (Ctrl+S writes there), else the file of
 * the first page, with the count of other files the pages come from. Null without pages.
 */
export function documentName(s: TitleInput, t: Strings): string | null {
  if (!s.doc.pages.length) return null;
  if (s.savePath) return baseName(s.savePath);
  const files = [...new Set(s.doc.pages.map((p) => p.sourceId))];
  const first = s.sources[files[0]]?.name;
  if (!first) return null;
  return files.length > 1 ? t.titleMoreFiles(first, files.length - 1) : first;
}

export function windowTitle(s: TitleInput, t: Strings): string {
  const name = documentName(s, t);
  if (name === null) return t.appTitle;
  return `${isDirty(s) ? "*" : ""}${name} - ${t.appTitle}`;
}
