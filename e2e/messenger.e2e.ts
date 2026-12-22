import { expect, test, type Page } from "@playwright/test";
import { logOn, menu, run, watchErrors, windowTitled } from "./helpers";

const main = (page: Page) => windowTitled(page, /^MSN Messenger$/);
async function chatWith(page: Page, name: string) {
  await run(page, "msnmsgr");
  await expect(page.locator(".msn-toast", { hasText: `${name} has just signed in` })).toBeVisible({ timeout: 15_000 });
  await page.locator(".msn-contact", { hasText: name }).dblclick();
  const chat = windowTitled(page, new RegExp(`^${name}.*Conversation`));
  await expect(chat).toBeVisible();
  return chat;
}

test("Messenger signs in by itself after logging on and says who comes online", async ({ page }) => {
  test.setTimeout(30_000);
  const errors = watchErrors(page);
  await logOn(page, { messenger: true });
  const tray = page.locator(".msn-tray");
  await expect(tray).toBeVisible();
  await expect(page.locator(".msn-toast", { hasText: "e-mail" })).toBeVisible({ timeout: 10_000 });
  await expect(page.locator(".msn-toast", { hasText: "has just signed in" })).toBeVisible({ timeout: 10_000 });
  await tray.dblclick();
  await expect(main(page).locator(".msn-contact", { hasText: "Deniz" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("a contact answers, and a nudge shakes the window once", async ({ page }) => {
  test.setTimeout(45_000);
  await logOn(page);
  const chat = await chatWith(page, "Deniz");
  await chat.getByLabel("Message", { exact: true }).fill("selam :)");
  await page.keyboard.press("Enter");
  const log = chat.getByRole("log");
  await expect(log).toContainText("selam");
  await expect(log.locator(".ico-emo-smile")).toBeVisible();
  await expect(log).toContainText(/Deniz.*says:/s, { timeout: 20_000 });
  await menu(chat, "Actions", "Send a Nudge");
  await expect(log).toContainText("You have just sent a nudge");
  await menu(chat, "Actions", "Send a Nudge");
  await expect(log).toContainText("You may not send a nudge that often.");
});

test("signing out lasts through a reload, and the button signs in again", async ({ page }) => {
  test.setTimeout(30_000);
  await logOn(page);
  await run(page, "msnmsgr");
  await expect(page.locator(".msn-contact").first()).toBeVisible({ timeout: 10_000 });
  await menu(main(page), "File", "Sign Out");
  const signIn = main(page).getByRole("button", { name: "Sign In" });
  await expect(signIn).toBeVisible();
  await page.reload();
  await expect(signIn).toBeVisible();
  await signIn.click();
  await expect(page.locator(".msn-contact").first()).toBeVisible({ timeout: 10_000 });
});
