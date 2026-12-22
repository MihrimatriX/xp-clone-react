import { expect, test } from "@playwright/test";
import { RANKS, SUITS, deal, move } from "../src/lib/solitaire";
import { logOn, run, windowTitled } from "./helpers";

const label = (c: { rank: number; suit: number }) => `${RANKS[c.rank]}${SUITS[c.suit]}`;

test("Solitaire: draw from the stock, drag a card onto a column, undo", async ({ page }) => {
  // Pin the shuffle so the test knows the layout; Solitaire's game number comes from Math.random.
  await page.addInitScript(() => {
    Math.random = () => 0.5;
  });
  await logOn(page);
  await run(page, "sol");
  const win = windowTitled(page, "Solitaire");
  await expect(win.locator(".sol-card")).toHaveCount(52);

  // Find a legal column-to-column move with the same rules the game uses.
  const game = deal(16001);
  let found: { card: string; target: string } | undefined;
  for (let a = 0; a < 7 && !found; a++)
    for (let b = 0; b < 7 && !found; b++)
      if (move(game, { kind: "tableau", i: a }, a, { kind: "tableau", i: b }))
        found = { card: label(game.tableau[a]![a]!), target: label(game.tableau[b]!.at(-1)!) };
  expect(found).toBeDefined();

  const card = win.locator(`[data-card="${found!.card}"]`),
    target = win.locator(`[data-card="${found!.target}"]`);
  const x = async (l: typeof card) => Math.round((await l.boundingBox())!.x);
  await page.waitForTimeout(300); // measure after the window's opening zoom
  const from = (await card.boundingBox())!,
    to = (await target.boundingBox())!;
  await page.mouse.move(from.x + 20, from.y + 10);
  await page.mouse.down();
  await page.mouse.move(to.x + 25, to.y + 30, { steps: 8 });
  await page.mouse.up();
  await expect.poll(async () => (await x(card)) - (await x(target))).toBe(0);
  await expect(win.locator(".sol-score")).toHaveText(/Score: 5|Score: 0/);

  await page.keyboard.press("Control+z");
  await expect.poll(async () => (await x(card)) - (await x(target))).not.toBe(0);

  await win.locator(".sol-slot.stock").click({ force: true });
  await expect(win.locator(".sol-card.red, .sol-card.black")).toHaveCount(8); // 7 column tops + 1 waste card
});

test("Media Player plays a tune from My Music", async ({ page }) => {
  await logOn(page);
  await run(page, "C:\\Documents and Settings\\User\\My Documents\\My Music\\Morning Hike.tune");
  await expect(windowTitled(page, /Morning Hike - Windows Media Player/)).toBeVisible();
  const win = windowTitled(page, /Windows Media Player/);
  await expect(win.getByRole("button", { name: "Pause" })).toBeVisible();
  await expect(win.locator(".wmp-time")).not.toHaveText("00:00", { timeout: 5000 });
  await expect(win.getByRole("option")).toHaveCount(3);
  await win.getByRole("button", { name: "Next" }).click();
  await expect(windowTitled(page, /Pixel Rain - Windows Media Player/)).toBeVisible();
  await win.getByRole("button", { name: "Pause" }).click();
  await expect(win.getByRole("button", { name: "Play", exact: true })).toBeVisible();

  await win.getByRole("button", { name: "Media Library" }).click();
  await expect(win.getByRole("row", { name: /Pixel Rain/ })).toBeVisible();
});

test("Media Player is one window: a second tune plays in the open player", async ({ page }) => {
  await logOn(page);
  const music = "C:\\Documents and Settings\\User\\My Documents\\My Music";
  await run(page, `${music}\\Morning Hike.tune`);
  await expect(windowTitled(page, /Morning Hike - Windows Media Player/)).toBeVisible();
  await run(page, `${music}\\Pixel Rain.tune`);
  await expect(windowTitled(page, /Pixel Rain - Windows Media Player/)).toBeVisible();
  await expect(windowTitled(page, /Windows Media Player/)).toHaveCount(1);
  // Opening the same tune again restarts it in that same window.
  await run(page, `${music}\\Pixel Rain.tune`);
  await expect(windowTitled(page, /Windows Media Player/)).toHaveCount(1);
  await expect(windowTitled(page, /Windows Media Player/).getByRole("button", { name: "Pause" })).toBeVisible();
});
