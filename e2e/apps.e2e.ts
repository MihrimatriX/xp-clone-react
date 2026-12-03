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
  await win.getByRole("button", { name: /Zoom In/ }).click();
  await expect(win.locator(".pv-zoom")).toHaveText(/%$/);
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
  const row = tm.getByRole("row", { name: /Calculator/ });
  await row.click();
  await tm.getByRole("button", { name: "End Task" }).click();
  await expect(windowTitled(page, "Calculator")).toHaveCount(0);
  await tm.getByRole("tab", { name: "Processes" }).click();
  await expect(tm.getByRole("row", { name: /explorer\.exe/ })).toBeVisible();
  await tm.getByRole("tab", { name: "Performance" }).click();
  await expect(tm.locator("canvas.tm-graph")).toBeVisible();
});
