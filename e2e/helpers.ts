import { expect, type Page } from "@playwright/test";

/** Every app reachable from Start > Run, with the title its window opens with. */
export const APPS: [id: string, title: RegExp][] = [
  ["explorer", /My Computer/],
  ["notepad", /Untitled - Notepad/],
  ["calc", /Calculator/],
  ["cmd", /Command Prompt/],
  ["winmine", /Minesweeper/],
  ["mspaint", /untitled - Paint/],
  ["iexplore", /Internet Explorer/],
  ["display", /Display Properties/],
  ["control", /Control Panel/],
  ["wordpad", /Document - WordPad/],
  ["imgview", /Windows Picture and Fax Viewer/],
  ["taskmgr", /Windows Task Manager/],
  ["sol", /Solitaire/],
  ["wmplayer", /Windows Media Player/],
];

export const PICS_PATH = "C:\\Documents and Settings\\User\\My Documents\\My Pictures";
export const DOCS_PATH = "C:\\Documents and Settings\\User\\My Documents";

/** Collects console errors and uncaught exceptions so a test can assert the page stayed clean. */
export function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  return errors;
}

/** Boots and logs on, ending on the desktop. A reload inside a session goes straight back to the desktop. */
export async function logOn(page: Page) {
  await page.goto("/");
  const tile = page.locator(".user-tile"),
    taskbar = page.locator(".taskbar");
  await expect(tile.or(taskbar)).toBeVisible({ timeout: 10_000 });
  if (await tile.isVisible()) await tile.click();
  await expect(taskbar).toBeVisible();
}

/** Opens an app the way a user would: Start > Run, type the command, Enter. */
export async function run(page: Page, command: string) {
  await page.locator(".start-button").dispatchEvent("mousedown");
  await page.getByText("Run...", { exact: true }).click();
  await page.locator(".run-dialog input").fill(command);
  await page.keyboard.press("Enter");
}

export const windowTitled = (page: Page, title: RegExp | string) =>
  page.locator(".win-frame").filter({ has: page.locator(".title-bar-text", { hasText: title }) });
