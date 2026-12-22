import { expect, type Locator, type Page } from "@playwright/test";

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
  ["msimn", /Inbox - Outlook Express/],
  ["msnmsgr", /MSN Messenger/],
  ["sysdm", /System Properties/],
  ["timedate", /Date and Time Properties/],
  ["mmsys", /Sounds and Audio Devices Properties/],
  ["access", /Accessibility Options/],
  ["appwiz", /Add or Remove Programs/],
  ["wscui", /Windows Security Center/],
  ["nusrmgr", /User Accounts/],
  ["helpctr", /Help and Support Center/],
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

/**
 * Boots and logs on, ending on the desktop. A reload inside a session goes straight back to the desktop.
 * Messenger stays out of it unless asked for: its toasts would cover what other tests click.
 */
export async function logOn(page: Page, { messenger = false } = {}) {
  if (!messenger)
    await page.addInitScript(() => {
      if (!sessionStorage.getItem("xp-messenger-session")) sessionStorage.setItem("xp-messenger-session", "off");
    });
  await page.goto("/");
  await skipToWelcome(page);
  const tile = page.locator(".user-tile"),
    taskbar = page.locator(".taskbar");
  if (await tile.isVisible()) await tile.click();
  await expect(taskbar).toBeVisible();
}

/** A click ends the BIOS screen, and another one the boot screen. */
export async function skipToWelcome(page: Page) {
  const bios = page.locator(".bios"),
    boot = page.locator(".boot"),
    there = page.locator(".user-tile, .taskbar");
  await expect(bios.or(boot).or(there)).toBeVisible({ timeout: 10_000 });
  if (await bios.isVisible()) await bios.click();
  await expect(boot.or(there)).toBeVisible();
  if (await boot.isVisible()) await boot.click();
  await expect(there).toBeVisible();
}

/** Opens an app the way a user would: Start > Run, type the command, Enter. */
export async function run(page: Page, command: string) {
  await page.locator(".start-button").dispatchEvent("mousedown");
  await page.getByText("Run...", { exact: true }).click();
  await page.locator(".run-dialog input").fill(command);
  await page.keyboard.press("Enter");
}

/** Picks an item from a window's menu bar, through submenus if need be. */
export async function menu(win: Locator, title: string, ...items: string[]) {
  await win.locator(".menubar-item", { hasText: new RegExp(`^${title}$`) }).dispatchEvent("mousedown");
  for (const [i, item] of items.entries()) {
    const entry = win.locator(".menubar .menu .label", { hasText: item }).first();
    if (i < items.length - 1) await entry.hover();
    else await entry.click();
  }
}

export const windowTitled = (page: Page, title: RegExp | string) =>
  page.locator(".win-frame").filter({ has: page.locator(".title-bar-text", { hasText: title }) });
