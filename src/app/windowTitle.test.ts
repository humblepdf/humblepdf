import { describe, expect, it } from "vitest";
import type { SourceInfo } from "../bindings/SourceInfo";
import { en } from "../i18n/en";
import { ja } from "../i18n/ja";
import { ko } from "../i18n/ko";
import { appendSources, emptyDocument, rotatePages, type OpenedEntry, type SourceMeta } from "../state/model";
import { windowTitle, type TitleInput } from "./windowTitle";

const pdfInfo = (n: number): SourceInfo => ({
  kind: "pdf",
  encrypted: false,
  image: null,
  pages: Array.from({ length: n }, (_, i) => ({
    pageIndex: i,
    box: { x0: 0, y0: 0, x1: 100, y1: 200 },
    baseRotation: 0,
    objects: [],
  })),
});

const entry = (id: string, name: string, pages = 2): OpenedEntry => ({
  sourceId: id,
  path: `C:\\docs\\${name}`,
  name,
  info: pdfInfo(pages),
});

/** A document opened from `entries` and not changed since (the saved state). */
function opened(...entries: OpenedEntry[]): TitleInput {
  let n = 0;
  const { doc, metas } = appendSources(emptyDocument(), entries, () => `p${++n}`);
  const sources: Record<string, SourceMeta> = Object.fromEntries(metas.map((m) => [m.id, m]));
  return { doc, savedDoc: doc, sources, savePath: null };
}

describe("windowTitle", () => {
  it("is the app name without pages", () => {
    const doc = emptyDocument();
    expect(windowTitle({ doc, savedDoc: doc, sources: {}, savePath: null }, ko)).toBe("HumblePDF");
  });

  it("names the opened file", () => {
    expect(windowTitle(opened(entry("a", "계약서.pdf")), ko)).toBe("계약서.pdf - HumblePDF");
    expect(windowTitle(opened(entry("a", "100% 확인.pdf")), en)).toBe("100% 확인.pdf - HumblePDF");
  });

  it("marks unsaved changes with an asterisk", () => {
    const s = opened(entry("a", "a.pdf"));
    const changed = { ...s, doc: rotatePages(s.doc, new Set([s.doc.pages[0].id]), 90) };
    expect(windowTitle(changed, ko)).toBe("*a.pdf - HumblePDF");
  });

  it("counts the other files the pages come from, from the first page's file", () => {
    const s = opened(entry("a", "a.pdf"), entry("b", "b.png", 1), entry("c", "c.pdf"));
    expect(windowTitle(s, ko)).toBe("a.pdf 외 2개 - HumblePDF");
    expect(windowTitle(s, en)).toBe("a.pdf and 2 more - HumblePDF");
    expect(windowTitle(s, ja)).toBe("a.pdf 他2件 - HumblePDF");

    // The first page decides the name; files without pages left are not counted.
    const pages = s.doc.pages;
    const doc = { ...s.doc, pages: [...pages.filter((p) => p.sourceId === "c"), ...pages.filter((p) => p.sourceId === "a")] };
    expect(windowTitle({ ...s, doc, savedDoc: doc }, en)).toBe("c.pdf and 1 more - HumblePDF");
  });

  it("names the saved file once saved", () => {
    const s = opened(entry("a", "a.pdf"), entry("b", "b.pdf"));
    expect(windowTitle({ ...s, savePath: "D:\\out\\merged.pdf" }, ko)).toBe("merged.pdf - HumblePDF");
    const changed = { ...s, savePath: "D:\\out\\merged.pdf", doc: rotatePages(s.doc, new Set([s.doc.pages[0].id]), 90) };
    expect(windowTitle(changed, ko)).toBe("*merged.pdf - HumblePDF");
  });
});
