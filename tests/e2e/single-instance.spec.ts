// M11 in browser mode: files from a second launch (double-click while the app runs) reach the
// running window (D46). window.__openFiles stands in for the shell's "open-files" event.
import { expect, test, type Page } from "@playwright/test";
import { fixtureUrl, waitForRenders, watch } from "./helpers";

const pageCount = (page: Page) => page.evaluate(() => window.__viewer!.model().pages.length);

async function arrive(page: Page, names: string[]) {
  await page.waitForFunction(() => typeof window.__openFiles === "function");
  await page.evaluate((paths) => window.__openFiles!(paths), names.map(fixtureUrl));
}

test("an empty window opens arriving files; a document with pages opens them in a new window", async ({ page }) => {
  const w = watch(page);
  await page.goto("/");

  // Empty: opened right away; one file is not a change (D42).
  await arrive(page, ["rotated.pdf"]);
  await waitForRenders(page);
  await expect.poll(() => pageCount(page)).toBeGreaterThan(0);
  const first = await pageCount(page);
  expect(await page.evaluate(() => window.__viewer!.dirty())).toBe(false);

  // Pages: no question; each arrival goes to one new window with all its paths, and this
  // document stays as it was.
  await arrive(page, ["mixed_sizes.pdf"]);
  await expect.poll(() => page.evaluate(() => window.__openedWindows)).toEqual([[fixtureUrl("mixed_sizes.pdf")]]);
  await arrive(page, ["mixed_sizes.pdf", "photo.jpg"]);
  await expect
    .poll(() => page.evaluate(() => window.__openedWindows))
    .toEqual([[fixtureUrl("mixed_sizes.pdf")], [fixtureUrl("mixed_sizes.pdf"), fixtureUrl("photo.jpg")]]);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(await pageCount(page)).toBe(first);
  expect(await page.evaluate(() => window.__viewer!.dirty())).toBe(false);

  expect(w.external).toEqual([]);
  expect(w.consoleProblems).toEqual([]);
});
