// Fit width shows no horizontal scrollbar at a fractional display scale (user report). At 150%
// the view can be a fraction of a CSS pixel narrower than its rounded clientWidth; content sized
// to clientWidth overflowed by that fraction, and WebView2 showed a scrollbar for it. Headless
// Edge does not draw a scrollbar for a sub-pixel overflow, so the test makes the view width
// fractional and checks that the content is no wider than the view.
import { expect, test, type Page } from "@playwright/test";
import { fixtureUrl, waitForIdle, waitForRenders } from "./helpers";

test.use({ deviceScaleFactor: 1.5 });

async function open(page: Page, width: number) {
  await page.setViewportSize({ width, height: 800 });
  await page.goto(`/?open=${fixtureUrl("links.pdf")}`);
  await page.addStyleTag({ content: "[data-testid=page-view] { width: calc(100% - 0.4px) !important; }" });
  await waitForRenders(page);
  await waitForIdle(page);
}

/** Content width minus the space inside the view, in CSS px (> 0 means it overflows). */
const overflow = (page: Page) =>
  page.getByTestId("page-view").evaluate((view) => {
    const el = view as HTMLElement;
    const inner = (el.firstElementChild as HTMLElement).getBoundingClientRect().width;
    const room = el.getBoundingClientRect().width - (el.offsetWidth - el.clientWidth);
    return inner - room;
  });

test("fit width content is no wider than the view at 150% display scale", async ({ page }) => {
  for (const width of [1200, 1201, 1001]) {
    await open(page, width);
    await expect(page.getByTestId("fit-width")).toHaveAttribute("aria-pressed", "true");
    expect(await overflow(page), `overflow at ${width}px`).toBeLessThanOrEqual(0.01);
  }
});

test("a page wider than the view still scrolls horizontally", async ({ page }) => {
  await open(page, 1200);
  for (let i = 0; i < 4; i++) await page.getByTestId("zoom-in").click();
  await waitForIdle(page);
  expect(await overflow(page)).toBeGreaterThan(100);
  const scroll = await page.getByTestId("page-view").evaluate((el) => el.scrollWidth - el.clientWidth);
  expect(scroll).toBeGreaterThan(100);
});
