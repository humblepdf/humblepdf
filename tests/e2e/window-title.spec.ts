// D57: the window title names the document ("*report.pdf - HumblePDF"), like other Windows
// editors. Browser mode sets document.title, the app sets the window's title the same way.
import { mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { repoRoot } from "../unit/cli";
import { fixtureUrl, waitForIdle, waitForRenders, watch } from "./helpers";

const outDir = join(repoRoot, "out", "title");
mkdirSync(outDir, { recursive: true });

async function open(page: Page, files: string[]) {
  await page.goto(`/?open=${files.map(fixtureUrl).join(",")}`);
  await waitForRenders(page);
  await waitForIdle(page);
}

test("the window title names the document and marks unsaved changes", async ({ page }) => {
  const w = watch(page);
  await page.goto("/");
  await expect(page.getByTestId("empty-state")).toBeVisible();
  await expect(page).toHaveTitle("HumblePDF");

  await open(page, ["mixed_sizes.pdf"]);
  await expect(page).toHaveTitle("mixed_sizes.pdf - HumblePDF");
  await page.keyboard.press("Control+]");
  await expect(page).toHaveTitle("*mixed_sizes.pdf - HumblePDF");
  await page.keyboard.press("Control+z");
  await expect(page).toHaveTitle("mixed_sizes.pdf - HumblePDF");

  // Several files at once: the first page's file and the count of the others; a merge is a change.
  await open(page, ["mixed_sizes.pdf", "rotated.pdf"]);
  await expect(page).toHaveTitle("*mixed_sizes.pdf 외 1개 - HumblePDF");

  // Once saved, the title names the saved file (Ctrl+S writes there again).
  const out = join(outDir, "merged.pdf");
  rmSync(out, { force: true });
  page.once("dialog", (d) => void d.accept("/__out/title/merged.pdf"));
  await page.keyboard.press("Control+s");
  await expect(page.getByText('"merged.pdf"에 저장했습니다.')).toBeVisible({ timeout: 30_000 });
  await expect(page).toHaveTitle("merged.pdf - HumblePDF");
  // Shortcuts and clicks wait until the saving dialog has closed.
  await expect(page.getByTestId("saving-dialog")).toHaveCount(0);
  await page.keyboard.press("Control+]");
  await expect(page).toHaveTitle("*merged.pdf - HumblePDF");

  await page.getByTestId("new-document").click();
  await page.getByTestId("unsaved-discard").click();
  await expect(page.getByTestId("empty-state")).toBeVisible();
  await expect(page).toHaveTitle("HumblePDF");

  expect(w.external).toEqual([]);
  expect(w.failed.filter((f) => !f.includes("/__export"))).toEqual([]);
  expect(w.consoleProblems).toEqual([]);
});

test.describe("in English", () => {
  test.use({ locale: "en-US" });

  test("the count of other files follows the UI language", async ({ page }) => {
    await open(page, ["mixed_sizes.pdf", "rotated.pdf", "photo.jpg"]);
    await expect(page).toHaveTitle("*mixed_sizes.pdf and 2 more - HumblePDF");
  });
});
