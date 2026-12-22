import { expect, test, type Page } from "@playwright/test";
import { APPS, logOn, run, skipToWelcome, watchErrors, windowTitled } from "./helpers";

/** What sticks out of the screen, by name. */
const outside = (page: Page, selector: string) =>
  page.locator(selector).evaluateAll((all) =>
    all
      .filter((e) => {
        const r = e.getBoundingClientRect();
        return r.width && (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1);
      })
      .map((e) => e.querySelector(".title-bar-text")?.textContent ?? e.className),
  );

test("the Welcome screen shows the user on a phone", async ({ page }) => {
  await page.goto("/");
  await skipToWelcome(page);
  expect(await outside(page, ".user-tile, .power-button, .welcome p")).toEqual([]);
});

for (const [i, half] of [APPS.slice(0, 12), APPS.slice(12)].entries())
  test(`every window fits a phone screen, upright and turned (${i + 1}/2)`, async ({ page }) => {
    test.setTimeout(60_000);
    const errors = watchErrors(page);
    const upright = page.viewportSize()!;
    await logOn(page);
    for (const [id, title] of half) {
      await run(page, id);
      const win = windowTitled(page, title);
      await expect(win).toBeVisible();
      expect(await outside(page, ".win-frame"), id).toEqual([]);
      await page.setViewportSize({ width: upright.height, height: upright.width });
      await expect.poll(() => outside(page, ".win-frame"), { message: `${id} turned` }).toEqual([]);
      await page.setViewportSize(upright);
      await expect.poll(() => outside(page, ".win-frame"), { message: `${id} turned back` }).toEqual([]);
      await win.locator(".title-bar").first().getByRole("button", { name: "Close" }).click();
      await expect(win).toHaveCount(0);
    }
    expect(errors).toEqual([]);
  });

test("the Start menu and its submenus stay on a phone screen", async ({ page }) => {
  await logOn(page);
  await page.mouse.move(0, 0); // logging on left a mouse behind that a phone doesn't have
  await page.locator(".start-button").tap();
  expect(await outside(page, ".start-menu")).toEqual([]);
  await page.getByText("All Programs").tap();
  await page.locator(".menu .label", { hasText: "Accessories" }).tap();
  await expect(page.locator(".menu .label", { hasText: "WordPad" })).toBeVisible();
  expect(await outside(page, ".start-menu .menu")).toEqual([]);
});
