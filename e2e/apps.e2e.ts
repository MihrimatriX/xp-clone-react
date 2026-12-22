import { expect, test } from "@playwright/test";
import { DOCS_PATH, PICS_PATH, logOn, run, windowTitled } from "./helpers";

test("Picture viewer opens a sample picture and walks the folder", async ({ page }) => {
  await logOn(page);
  await run(page, `${PICS_PATH}\\Aurora.svg`);
  const win = windowTitled(page, /Aurora\.svg - Windows Picture and Fax Viewer/);
  await expect(win.locator(".pv-stage img")).toBeVisible();
  await win.getByRole("button", { name: /Next Image/ }).click();
  await expect(windowTitled(page, /Lake\.svg/)).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(windowTitled(page, /Aurora\.svg/)).toBeVisible();
  const width = async () => (await win.locator(".pv-stage img").boundingBox())!.width;
  const fitted = await width();
  await win.getByRole("button", { name: /Zoom In/ }).click();
  await expect.poll(width).toBeGreaterThan(fitted);

  // SVG samples rotate too, as vectors: a 640x480 picture becomes 480x640.
  const size = () => win.locator(".pv-stage img").evaluate((i: HTMLImageElement) => [i.naturalWidth, i.naturalHeight]);
  expect(await size()).toEqual([640, 480]);
  await win.getByRole("button", { name: /Rotate Clockwise/ }).click();
  await expect.poll(size).toEqual([480, 640]);
  await win.getByRole("button", { name: /Rotate Counterclockwise/ }).click();
  await expect.poll(size).toEqual([640, 480]);
});

test("WordPad formats, saves and reopens a document", async ({ page }) => {
  await logOn(page);
  await run(page, "wordpad");
  const doc = page.getByRole("textbox", { name: "Document" });
  await doc.click();
  await page.keyboard.press("Control+b");
  await page.keyboard.type("Bold words");
  await page.keyboard.press("Control+s");
  await page.locator("#fd-name").fill("e2e.rtf");
  await page.keyboard.press("Enter");
  await expect(windowTitled(page, "e2e.rtf - WordPad")).toBeVisible();
  await page.keyboard.press("Alt+F4");

  await run(page, `${DOCS_PATH}\\e2e.rtf`);
  const reopened = page.getByRole("textbox", { name: "Document" });
  await expect(reopened).toContainText("Bold words");
  await expect(reopened.locator("b, strong, [style*='bold']")).toHaveCount(1);
});

test("WordPad keeps formatting off across Enter and keeps focus after Cancel", async ({ page }) => {
  await logOn(page);
  await run(page, "wordpad");
  const doc = page.getByRole("textbox", { name: "Document" });
  await doc.click();
  await page.keyboard.press("Control+i");
  await page.keyboard.type("slanted");
  await page.keyboard.press("Control+i");
  await page.keyboard.press("Control+e");
  await page.keyboard.press("Enter");
  await page.keyboard.type("upright");
  await expect(doc.locator("[style*='italic'], i, em")).toHaveText("slanted");

  // Cancel on the save prompt goes back to the document, so shortcuts keep working.
  await page.keyboard.press("Alt+F4");
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(doc).toBeFocused();
  await page.keyboard.press("Control+s");
  await expect(page.locator("#fd-name")).toBeVisible();
});

test("WordPad strips scripts from a hostile .rtf", async ({ page }) => {
  await logOn(page);
  await run(page, "notepad");
  await page
    .locator(".notepad textarea")
    .fill('<img src=x onerror="window.__pwned=1"><b onclick="x()">hi</b><script>window.__pwned=1</script>');
  await page.keyboard.press("Control+s");
  await page.locator("#fd-name").fill("evil.rtf");
  await page.keyboard.press("Enter");
  await run(page, `${DOCS_PATH}\\evil.rtf`);
  const doc = page.getByRole("textbox", { name: "Document" });
  await expect(doc).toContainText("hi");
  expect(await doc.innerHTML()).toBe("<b>hi</b>");
  expect(await page.evaluate(() => (window as { __pwned?: number }).__pwned)).toBeUndefined();
});

test("Task Manager lists windows and ends a task", async ({ page }) => {
  await logOn(page);
  await run(page, "calc");
  await page.locator(".tasks").click({ button: "right", position: { x: 600, y: 10 } });
  await page.getByText("Task Manager", { exact: true }).click();
  const tm = windowTitled(page, "Windows Task Manager");
  await expect(tm.getByRole("row", { name: /Windows Task Manager/ })).toBeVisible(); // XP lists itself
  const row = tm.getByRole("row", { name: /Calculator/ });
  await row.click();
  await tm.getByRole("button", { name: "End Task" }).click();
  await expect(windowTitled(page, "Calculator")).toHaveCount(0);
  await tm.getByRole("tab", { name: "Processes" }).click();
  await expect(tm.getByRole("row", { name: /explorer\.exe/ })).toBeVisible();
  await tm.getByRole("tab", { name: "Performance" }).click();
  await expect(tm.locator("canvas.tm-graph")).toHaveCount(2); // CPU and page file
  await expect(tm.getByText("Commit Charge (K)")).toBeInViewport();
});
