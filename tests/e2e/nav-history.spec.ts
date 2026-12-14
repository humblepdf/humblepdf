// M19: back and forward after a link or a page number (SPEC 6.2, D54). links.pdf is described
// in links.spec.ts: page 1 links to page 3 (line at 710), page 2 (660) and the next page (560).
import { expect, test, type Page } from "@playwright/test";
import { fixtureUrl, waitForIdle, waitForRenders, watch } from "./helpers";

async function open(page: Page, files = fixtureUrl("links.pdf")) {
  await page.goto(`/?open=${files}`);
  await waitForRenders(page);
  await waitForIdle(page);
}

const back = (page: Page) => page.getByTestId("nav-back");
const forward = (page: Page) => page.getByTestId("nav-forward");
const current = (page: Page) => page.evaluate(() => window.__viewer!.view().currentPage);
const scrollTop = (page: Page) => page.getByTestId("page-view").evaluate((el) => el.scrollTop);

async function scrollTo(page: Page, top: number) {
  await page.getByTestId("page-view").evaluate((el, y) => {
    el.scrollTop = y;
  }, top);
  await waitForIdle(page);
}

async function typePage(page: Page, n: number) {
  const input = page.getByTestId("page-input");
  await input.fill(String(n));
  await input.press("Enter");
  await waitForIdle(page);
}

/** Clicks the linked line at `baseline` on page 1. */
async function clickLine(page: Page, baseline: number) {
  await expect(page.locator('[data-testid=page][data-page-index="0"]')).toHaveAttribute("data-links", "6");
  const p = await page.evaluate((y) => window.__viewer!.clientPoint(0, 120, y), baseline + 8);
  await page.mouse.click(p.x, p.y);
  await waitForIdle(page);
}

/** User-space y of page `index` at the top of the view. */
const topY = (page: Page, index: number) =>
  page.evaluate((i) => {
    const r = document.querySelector("[data-testid=page-view]")!.getBoundingClientRect();
    return window.__viewer!.userPoint(i, r.left + 12, r.top + 12).y;
  }, index);

/** A side button of the mouse: 3 = back, 4 = forward. */
const sideButton = (page: Page, button: 3 | 4) =>
  page.evaluate((b) => {
    const el = document.querySelector("[data-testid=page-view]")!;
    return ["mousedown", "mouseup"].map(
      (type) => !el.dispatchEvent(new MouseEvent(type, { button: b, bubbles: true, cancelable: true })),
    );
  }, button);

test("back returns to the place a link was followed from: keys, buttons and the mouse", async ({ page }) => {
  const w = watch(page);
  await open(page);
  const depth = await page.evaluate(() => window.__viewer!.undoDepth());
  await expect(back(page)).toBeDisabled();
  await expect(forward(page)).toBeDisabled();
  await page.keyboard.press("Alt+ArrowLeft"); // nowhere to go
  expect(page.url()).toContain("links.pdf");

  await scrollTo(page, 40);
  await clickLine(page, 660);
  expect(await current(page)).toBe(1);
  const there = await scrollTop(page);
  await expect(back(page)).toBeEnabled();

  await page.keyboard.press("Alt+ArrowLeft");
  await expect.poll(() => scrollTop(page)).toBe(40);
  await expect(back(page)).toBeDisabled();
  await page.keyboard.press("Alt+ArrowRight");
  await expect.poll(async () => Math.abs((await scrollTop(page)) - there)).toBeLessThanOrEqual(1);

  await back(page).click();
  await expect.poll(() => scrollTop(page)).toBe(40);
  await forward(page).click();
  await expect.poll(() => current(page)).toBe(1);

  // Both events are kept from the WebView, whose own history would leave the page.
  expect(await sideButton(page, 3)).toEqual([true, true]);
  await expect.poll(() => scrollTop(page)).toBe(40);
  expect(await sideButton(page, 4)).toEqual([true, true]);
  await expect.poll(() => current(page)).toBe(1);

  // A new jump after going back leaves nothing to go forward to.
  await back(page).click();
  await waitForIdle(page);
  await clickLine(page, 560);
  await expect(forward(page)).toBeDisabled();
  await expect(back(page)).toBeEnabled();

  expect(await page.evaluate(() => window.__viewer!.dirty())).toBe(false);
  expect(await page.evaluate(() => window.__viewer!.undoDepth())).toBe(depth);
  expect(w.external).toEqual([]);
  expect(w.consoleProblems).toEqual([]);
});

test("the page number is remembered, thumbnails and scrolling are not; zooming keeps the place", async ({ page }) => {
  await open(page, fixtureUrl("pages_300.pdf"));
  await page.getByTestId("thumbnail").nth(1).click();
  await waitForIdle(page);
  await scrollTo(page, (await scrollTop(page)) + 200);
  await expect(back(page)).toBeDisabled();

  const y = await topY(page, 1);
  await typePage(page, 200);
  expect(await current(page)).toBe(199);
  for (let i = 0; i < 2; i++) await page.getByTestId("zoom-in").click();
  await waitForIdle(page);
  // The page number still has the focus here.
  await page.getByTestId("page-input").focus();
  await page.keyboard.press("Alt+ArrowLeft");
  await expect.poll(() => current(page)).toBe(1);
  await waitForIdle(page);
  expect(Math.abs((await topY(page, 1)) - y)).toBeLessThan(2);

  // The same page number again goes nowhere, so it leaves nothing behind.
  await typePage(page, 200);
  await typePage(page, 200);
  await back(page).click();
  await expect.poll(() => current(page)).toBe(1);
  await expect(back(page)).toBeDisabled();
});

test("back follows moved pages and skips deleted ones; a new document starts empty", async ({ page }) => {
  await open(page, fixtureUrl("rotated.pdf"));
  await typePage(page, 3);
  await typePage(page, 5);
  // Back would go to page 3, then 1. Page 3 goes away.
  await page.getByTestId("thumbnail").nth(2).click();
  await page.keyboard.press("Delete");
  await expect(page.getByTestId("thumbnail")).toHaveCount(4);
  // Page 1 moves down one place.
  const label = (await page.evaluate(() => window.__viewer!.pageLabels()))[0];
  const a = (await page.getByTestId("thumbnail").nth(0).boundingBox())!;
  const b = (await page.getByTestId("thumbnail").nth(1).boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height - 4, { steps: 8 });
  await page.mouse.up();
  expect((await page.evaluate(() => window.__viewer!.pageLabels()))[1]).toBe(label);

  await back(page).click();
  await expect.poll(() => current(page)).toBe(1);
  await expect(back(page)).toBeDisabled();
  await expect(forward(page)).toBeEnabled();

  await page.keyboard.press("Control+N");
  await page.getByTestId("unsaved-discard").click();
  await expect(page.getByTestId("page")).toHaveCount(0);
  await expect(forward(page)).toBeDisabled();
});

for (const lang of ["ko", "en", "ja"]) {
  test(`the toolbar fits a 960 px window (${lang})`, async ({ page }) => {
    await page.setViewportSize({ width: 960, height: 700 });
    await open(page, `${fixtureUrl("text_select.pdf")},${fixtureUrl("photo.jpg")}`);
    await page.getByTestId("more-menu").click();
    await page.getByTestId(`language-${lang}`).click();
    for (const width of [960, 1001, 1081, 1200]) {
      await page.setViewportSize({ width, height: 700 });
      await typePage(page, 99); // the image page: its fit buttons need the most room
      const size = await page.locator("header").evaluate((el) => [el.scrollWidth, el.clientWidth]);
      expect(size[0], `${width}px`).toBeLessThanOrEqual(size[1]);
      const more = (await page.getByTestId("more-menu").boundingBox())!;
      expect(more.x + more.width, `${width}px`).toBeLessThanOrEqual(width);
    }
  });
}
