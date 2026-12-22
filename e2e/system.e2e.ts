import { expect, test, type Locator } from "@playwright/test";
import { DOCS_PATH, logOn, menu, run, windowTitled } from "./helpers";

test("Explorer: hidden system folders, new folder, Recycle Bin and back", async ({ page }) => {
  await logOn(page);
  await run(page, "C:\\");
  const win = page.locator(".win-frame").last();
  await expect(win.getByText("These files are hidden.")).toBeVisible();
  await win.getByText("Show the contents of this folder").click();
  await win.locator(".file", { hasText: "Documents and Settings" }).dblclick();
  await win.locator(".file", { has: page.getByText("User", { exact: true }) }).dblclick();
  await win.locator(".file", { hasText: "My Documents" }).dblclick();
  await expect(windowTitled(page, "My Documents")).toBeVisible();

  await win.getByText("Make a new folder").click();
  await page.keyboard.type("Letters");
  await page.keyboard.press("Enter");
  const folder = win.locator(".file", { hasText: "Letters" });
  await expect(folder).toBeVisible();
  await folder.click();
  await page.keyboard.press("Delete");
  await page.getByRole("button", { name: "Yes" }).click();
  await expect(folder).toHaveCount(0);

  await page.keyboard.press("Alt+F4");
  await page.locator(".desk-icon", { hasText: "Recycle Bin" }).dblclick();
  const bin = windowTitled(page, "Recycle Bin");
  await expect(bin.locator(".file", { hasText: "Letters" })).toBeVisible();
  await bin.getByText("Restore all items").click();
  await expect(bin.locator(".file")).toHaveCount(0);
});

test("Search finds files by name", async ({ page }) => {
  await logOn(page);
  await page.locator(".start-button").dispatchEvent("mousedown");
  await page.locator(".start-menu").getByText("Search", { exact: true }).click();
  await page.locator(".search-card input").first().fill("*.txt");
  await page.keyboard.press("Enter");
  await expect(page.locator(".file", { hasText: "notes" })).toBeVisible();
});

test("Control Panel: a category leads to its settings, and Classic View lists them all", async ({ page }) => {
  await logOn(page);
  await run(page, "control");
  const win = page.locator(".win-frame").first();
  await win.getByText("Appearance and Themes", { exact: true }).click();
  await win.getByText("Choose a screen saver").click();
  await expect(windowTitled(page, "Display Properties").getByLabel("Screen saver", { exact: true })).toBeVisible();
  await windowTitled(page, "Display Properties").getByRole("button", { name: "Cancel" }).click();
  await win.getByText("Switch to Classic View").click();
  await expect(win.locator(".file")).not.toHaveCount(0);
});

test("Display Properties: Apply changes the background and the colors, Cancel doesn't", async ({ page }) => {
  await logOn(page);
  await run(page, "display");
  const win = windowTitled(page, "Display Properties");
  const background = () =>
    page.evaluate(
      () => (JSON.parse(localStorage.getItem("xp-settings")!) as { state: { wallpaper: string } }).state.wallpaper,
    );
  await win.getByRole("tab", { name: "Desktop" }).click();
  await win.getByRole("option", { name: "Azul" }).click();
  await win.getByRole("button", { name: "Apply" }).click();
  await expect.poll(background).toBe("Azul");
  await win.getByRole("option", { name: "Red Moon Desert" }).click();
  await win.getByRole("button", { name: "Cancel" }).click();
  await expect(win).toHaveCount(0);
  expect(await background()).toBe("Azul");
});

test("Notepad finds and replaces", async ({ page }) => {
  await logOn(page);
  await run(page, "notepad");
  const area = page.locator(".notepad textarea");
  await area.fill("one two one");
  await page.keyboard.press("Control+h");
  const box = page.getByRole("dialog", { name: "Replace" });
  await box.getByLabel("Find what:").fill("one");
  await box.getByLabel("Replace with:").fill("three");
  await box.getByRole("button", { name: "Replace All" }).click();
  await expect(area).toHaveValue("three two three");
  await box.getByLabel("Find what:").fill("nowhere");
  await box.getByRole("button", { name: "Find Next" }).click();
  await expect(page.getByText('Cannot find "nowhere"')).toBeVisible();
});

test("Paint draws, selects, undoes and inverts", async ({ page }) => {
  await logOn(page);
  await run(page, "mspaint");
  const win = windowTitled(page, "Paint"),
    canvas = win.locator(".paint-sheet canvas").first();
  const pixel = (x: number, y: number) =>
    canvas.evaluate(
      (c: HTMLCanvasElement, [px, py]) => [...c.getContext("2d")!.getImageData(px!, py!, 1, 1).data].slice(0, 3),
      [x, y],
    );
  const drag = async (l: Locator, x0: number, y0: number, x1: number, y1: number) => {
    const b = (await l.boundingBox())!;
    await page.mouse.move(b.x + x0, b.y + y0);
    await page.mouse.down();
    await page.mouse.move(b.x + x1, b.y + y1, { steps: 5 });
    await page.mouse.up();
  };
  await page.waitForTimeout(300); // measure after the window's opening zoom
  await win.locator('button[title="Rectangle"]').click();
  await win.locator(".paint-options button").nth(2).click(); // filled
  await drag(canvas, 20, 20, 60, 60);
  expect(await pixel(40, 40)).toEqual([0, 0, 0]);
  // Move the square: what it leaves behind is the background color.
  await win.locator('button[title="Select"]').click();
  await drag(canvas, 10, 10, 70, 70);
  await drag(canvas, 40, 40, 140, 40);
  await win.locator('button[title="Pencil"]').click();
  await expect.poll(() => pixel(40, 40)).toEqual([255, 255, 255]);
  expect(await pixel(140, 40)).toEqual([0, 0, 0]);
  await menu(win, "Image", "Invert Colors");
  await expect.poll(() => pixel(40, 40)).toEqual([0, 0, 0]);
  await page.keyboard.press("Control+z");
  await expect.poll(() => pixel(40, 40)).toEqual([255, 255, 255]);
});

test("Calculator: Scientific keeps the number, knows precedence and other bases", async ({ page }) => {
  await logOn(page);
  await run(page, "calc");
  const win = windowTitled(page, "Calculator"),
    display = win.getByLabel("Display");
  await page.keyboard.type("12");
  await menu(win, "View", "Scientific");
  await expect(display).toHaveValue("12.");
  await page.keyboard.type("+3*4=");
  await expect(display).toHaveValue("24.");
  await win.getByText("Hex", { exact: true }).click();
  await expect(display).toHaveValue("18");
  await win.getByRole("button", { name: "C", exact: true }).first().click();
  await expect(display).toHaveValue("0");
  await menu(win, "View", "Standard");
  await expect(win.getByRole("button", { name: "sqrt" })).toBeVisible();
});

test("Outlook Express: a draft is kept, finished later and found again", async ({ page }) => {
  await logOn(page);
  await run(page, "msimn");
  const oe = windowTitled(page, "Outlook Express").first();
  await expect(oe.getByRole("row", { name: /Welcome to Outlook Express/ })).toBeVisible();
  await oe.getByRole("button", { name: "Create Mail" }).click();
  await windowTitled(page, "New Message").getByLabel("Subject:").fill("Picnic");
  await page.keyboard.press("Alt+F4");
  await page.getByRole("button", { name: "Yes" }).click();
  await page.getByRole("button", { name: "OK", exact: true }).click();

  await oe.getByRole("treeitem", { name: "Drafts" }).locator(".tree-node").click();
  await oe.getByRole("row", { name: /Picnic/ }).dblclick();
  const draft = windowTitled(page, /^Picnic$/);
  await draft.getByLabel("To:").fill("nobody");
  await draft.getByRole("button", { name: "Send" }).click();
  await expect(page.getByText("The address 'nobody' is not a valid e-mail address.")).toBeVisible();
  await page.getByRole("button", { name: "OK", exact: true }).click();

  await page.keyboard.press("Alt+F4");
  await page.getByRole("button", { name: "No", exact: true }).click();
  await oe.getByRole("button", { name: "Delete" }).click();
  await oe.getByRole("treeitem", { name: "Deleted Items" }).locator(".tree-node").click();
  await expect(oe.getByRole("row", { name: /Picnic/ })).toBeVisible();
});

test("a file opened from Run lands in My Recent Documents", async ({ page }) => {
  await logOn(page);
  await run(page, `${DOCS_PATH}\\notes.txt`);
  await expect(windowTitled(page, /notes/)).toBeVisible();
  await page.locator(".start-button").dispatchEvent("mousedown");
  await page.getByText("My Recent Documents").hover();
  await expect(page.locator(".start-menu .menu").getByText("notes")).toBeVisible();
});

test("Screen savers: each one draws, and any key ends it", async ({ page }) => {
  test.slow(); // eleven of them, some in 3-D on a machine without a graphics card
  await logOn(page);
  await run(page, "display");
  const win = windowTitled(page, "Display Properties");
  await win.getByRole("tab", { name: "Screen Saver" }).click();
  const list = win.getByLabel("Screen saver", { exact: true });
  const names = await list.locator("option").allTextContents();
  expect(names).toEqual([
    "(None)",
    "3D FlowerBox",
    "3D Flying Objects",
    "3D Pipes",
    "3D Text",
    "Beziers",
    "Blank",
    "Marquee",
    "My Pictures Slideshow",
    "Mystify",
    "Starfield",
    "Windows XP",
  ]);
  for (const name of names.slice(1)) {
    await list.selectOption(name);
    await win.getByRole("button", { name: "Preview" }).click();
    const saver = page.locator(".saver");
    await expect(saver).toBeVisible();
    if (name === "Windows XP") await expect(saver.locator(".xp-logo")).toBeVisible();
    else if (name !== "Blank")
      // A picture of one single color compresses to next to nothing.
      await expect.poll(async () => (await saver.screenshot()).length, { message: name }).toBeGreaterThan(6000);
    await expect(async () => {
      await page.keyboard.press("a"); // it only listens once the click that started it is over
      await expect(saver).toHaveCount(0, { timeout: 300 });
    }).toPass();
  }
});

test("Screen savers keep their own settings, also through a dialog on top of a dialog", async ({ page }) => {
  await logOn(page);
  await run(page, "display");
  const win = windowTitled(page, "Display Properties");
  await win.getByRole("tab", { name: "Screen Saver" }).click();
  await win.getByLabel("Screen saver", { exact: true }).selectOption("Marquee");
  await win.getByRole("button", { name: "Settings", exact: true }).click();
  const setup = page.getByRole("alertdialog", { name: "Marquee Setup" });
  await setup.getByLabel("Text:").fill("Hello there");
  await setup.getByRole("button", { name: "Background color" }).click();
  const color = page.getByRole("alertdialog", { name: "Color", exact: true });
  await color.getByRole("button", { name: "#ff0000" }).first().click();
  await color.getByRole("button", { name: "OK" }).click();
  await expect(setup.getByLabel("Text:")).toHaveValue("Hello there");
  await setup.getByRole("button", { name: "OK" }).click();
  await win.getByRole("button", { name: "OK" }).click();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("xp-settings")!) as { state: object });
  expect(saved.state).toMatchObject({
    saver: "Marquee",
    savers: { Marquee: { text: "Hello there", background: "#ff0000" } },
  });
});

test("My Pictures Slideshow turns pages with the arrow keys", async ({ page }) => {
  await page.addInitScript(() => {
    const options = { "My Pictures Slideshow": { effects: false, seconds: 60 } };
    localStorage.setItem(
      "xp-settings",
      JSON.stringify({ state: { saver: "My Pictures Slideshow", savers: options }, version: 3 }),
    );
  });
  await logOn(page);
  await run(page, "display");
  const win = windowTitled(page, "Display Properties");
  await win.getByRole("tab", { name: "Screen Saver" }).click();
  await win.getByRole("button", { name: "Preview" }).click();
  const saver = page.locator(".saver");
  await page.waitForTimeout(1000); // faded in, and listening
  const first = await saver.screenshot();
  await page.keyboard.press("ArrowRight");
  await expect.poll(async () => (await saver.screenshot()).equals(first)).toBe(false);
  await page.keyboard.press("ArrowLeft");
  await expect.poll(async () => (await saver.screenshot()).equals(first)).toBe(true);
  await page.keyboard.press("Escape");
  await expect(saver).toHaveCount(0);
});
