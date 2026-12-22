import { expect, test } from "@playwright/test";
import { APPS, logOn, run, watchErrors, windowTitled } from "./helpers";

test("boots, logs on and shows the desktop without errors", async ({ page }) => {
  const errors = watchErrors(page);
  await logOn(page);
  await expect(page.locator(".desk-icon")).not.toHaveCount(0);
  await expect(page.locator(".start-button")).toBeVisible();
  expect(errors).toEqual([]);
});

for (const [id, title] of APPS) {
  test(`${id} opens from Run and closes cleanly`, async ({ page }) => {
    const errors = watchErrors(page);
    await logOn(page);
    await run(page, id);
    const win = windowTitled(page, title);
    await expect(win).toBeVisible();
    await expect(page.locator(".task", { hasText: title })).toBeVisible();
    await win.locator(".title-bar").first().getByRole("button", { name: "Close" }).click();
    await expect(win).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}

test("minimize, restore from the taskbar and maximize", async ({ page }) => {
  await logOn(page);
  await run(page, "notepad");
  const win = windowTitled(page, /Notepad/);
  await win.getByRole("button", { name: "Minimize" }).click();
  await expect(win).toHaveClass(/\bmin\b/);
  await page.locator(".task", { hasText: "Notepad" }).click();
  await expect(win).not.toHaveClass(/\bmin\b/);
  await win.getByRole("button", { name: "Maximize" }).click();
  await expect(win.locator(".window")).toHaveClass(/\bmax\b/);
  await win.getByRole("button", { name: "Restore" }).click();
  await expect(win.locator(".window")).not.toHaveClass(/\bmax\b/);
});

test("Notepad saves a file that survives a reload", async ({ page }) => {
  await logOn(page);
  await run(page, "notepad");
  await page.locator(".notepad textarea").fill("hello from e2e");
  await page.keyboard.press("Control+s");
  await page.locator("#fd-name").fill("e2e.txt");
  await page.keyboard.press("Enter");
  await expect(windowTitled(page, "e2e.txt - Notepad")).toBeVisible();

  await page.reload();
  await logOn(page);
  await run(page, "cmd");
  await page.keyboard.type('type "C:\\Documents and Settings\\User\\My Documents\\e2e.txt"');
  await page.keyboard.press("Enter");
  await expect(page.locator(".cmd")).toContainText("hello from e2e");
});

test("Alt+F4 closes the active window", async ({ page }) => {
  await logOn(page);
  await run(page, "calc");
  await expect(windowTitled(page, "Calculator")).toBeVisible();
  await page.keyboard.press("Alt+F4");
  await expect(page.locator(".win-frame")).toHaveCount(0);
});
