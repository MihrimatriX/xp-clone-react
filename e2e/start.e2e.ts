import { expect, test } from "@playwright/test";
import { logOn, watchErrors, windowTitled } from "./helpers";

test("the computer starts by itself: BIOS with the Energy Star, boot screen, Welcome", async ({ page }) => {
  test.setTimeout(40_000);
  const errors = watchErrors(page);
  await page.goto("/");
  await expect(page.locator(".bios")).toContainText("Award Modular BIOS");
  await expect(page.locator(".bios img")).toHaveJSProperty("complete", true);
  await expect(page.locator(".bios img")).not.toHaveJSProperty("naturalWidth", 0);
  await expect(page.locator(".boot")).toBeVisible({ timeout: 12_000 });
  await expect(page.locator(".user-tile")).toBeVisible({ timeout: 12_000 });
  expect(errors).toEqual([]);
});

test("DEL opens the CMOS Setup, and what F10 saves is still there the next time", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".bios")).toBeVisible();
  await page.keyboard.press("Delete");
  const setup = page.locator(".bios-setup");
  await expect(setup).toContainText("CMOS Setup Utility");
  await setup.getByText("Advanced BIOS Features").click();
  const quick = setup.locator("li", { hasText: "Quick Power On Self Test" });
  const before = await quick.locator("b").innerText();
  await quick.click();
  await expect(quick.locator("b")).not.toHaveText(before);
  const after = await quick.locator("b").innerText();
  await page.keyboard.press("F10");
  await page.keyboard.press("y");
  await expect(setup).toHaveCount(0);

  await page.keyboard.press("Delete");
  await setup.getByText("Advanced BIOS Features").click();
  await expect(quick.locator("b")).toHaveText(after);
});

test("the head describes the site, and everything it links to is there", async ({ page, request }) => {
  const html = await (await request.get("/")).text();
  const href = (rel: string) => html.match(new RegExp(`<link rel="${rel}"[^>]*? href="([^"]+)"`))?.[1];
  const content = (name: string) => html.match(new RegExp(`(?:name|property)="${name}" content="([^"]+)"`))?.[1];
  expect(content("description")).toContain("Windows XP");
  expect(content("twitter:card")).toBe("summary_large_image");
  const { origin } = new URL(href("canonical")!);
  expect(content("og:url")).toBe(`${origin}/`);
  for (const url of [content("og:image")!, "/favicon.ico", `/${href("apple-touch-icon")}`, `/${href("manifest")}`]) {
    const answer = await request.get(url);
    expect(answer.status(), url).toBe(200);
  }
  const { icons } = await (await request.get(`/${href("manifest")}`)).json();
  for (const { src } of icons) expect((await request.get(`/${src}`)).headers()["content-type"]).toBe("image/png");
  expect(await (await request.get("/robots.txt")).text()).toContain(`Sitemap: ${origin}/sitemap.xml`);
  expect(await (await request.get("/sitemap.xml")).text()).toContain(`<loc>${origin}/</loc>`);

  const missing = await page.goto("/no/such/page");
  expect(missing!.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("The page cannot be found");
  await page.getByRole("link", { name: "XP Desktop" }).click();
  await expect(page.locator(".bios")).toBeVisible();
});

const icon = (name: string) => `.desk-icon:has(.label:text-is("${name}"))`;

test("every program on the desktop opens from its shortcut", async ({ page }) => {
  const errors = watchErrors(page);
  await logOn(page);
  for (const [name, title] of [
    ["Outlook Express", /Outlook Express/],
    ["MSN Messenger 7.5", /MSN Messenger/],
    ["Windows Media Player", /Windows Media Player/],
    ["Paint", /untitled - Paint/],
    ["WordPad", /Document - WordPad/],
    ["Notepad", /Untitled - Notepad/],
    ["Calculator", /Calculator/],
    ["Minesweeper", /Minesweeper/],
    ["Solitaire", /Solitaire/],
    ["Command Prompt", /Command Prompt/],
  ] as const) {
    // Straight to the icon: the windows opened so far may lie on top of it.
    await page.locator(icon(name)).dispatchEvent("dblclick");
    await expect(windowTitled(page, title)).toBeVisible();
  }
  expect(errors).toEqual([]);
});

test("a shortcut can be made, renamed and followed, and says so when its target is gone", async ({ page }) => {
  await logOn(page);
  await page.locator(icon("My Documents")).dblclick();
  const docs = windowTitled(page, "My Documents");
  await docs.locator(".file", { hasText: "notes" }).click({ button: "right" });
  await page.locator(".menu .label", { hasText: "Send To" }).hover();
  await page.locator(".menu .label", { hasText: "Desktop (create shortcut)" }).click();
  const link = page.locator(icon("Shortcut to notes"));
  await link.dispatchEvent("dblclick");
  await expect(windowTitled(page, "notes.txt - Notepad")).toBeVisible();
  await windowTitled(page, "notes.txt - Notepad").getByRole("button", { name: "Close" }).click();

  await docs.locator(".file", { hasText: "notes" }).click();
  await page.keyboard.press("Delete");
  await page.locator(".msgbox button", { hasText: "Yes" }).click();
  await link.dispatchEvent("dblclick");
  await expect(page.locator(".msgbox")).toContainText("this shortcut will no longer work properly");
  await page.locator(".msgbox button", { hasText: "Yes" }).click();
  await expect(link).toHaveCount(0);
});
