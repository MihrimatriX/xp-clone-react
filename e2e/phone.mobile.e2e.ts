import { expect, test } from "@playwright/test";
import { logOn, run, watchErrors, windowTitled } from "./helpers";

test("windows fit a phone screen", async ({ page }) => {
  const errors = watchErrors(page);
  await logOn(page);
  for (const [id, title] of [
    ["notepad", /Notepad/],
    ["calc", /Calculator/],
  ] as const) {
    await run(page, id);
    const box = await windowTitled(page, title).boundingBox();
    const vw = page.viewportSize()!.width;
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(vw + 1);
  }
  expect(errors).toEqual([]);
});
