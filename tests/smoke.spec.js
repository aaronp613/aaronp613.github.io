import { test, expect } from "@playwright/test";

// Fails a test if the page logs a JavaScript error.
function trackErrors(page) {
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  return errors;
}

test.describe("portfolio", () => {
  test("loads and renders the generated cards", async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto("/");
    const leaks = page.locator("#leaks .article-card");
    expect(await leaks.count()).toBeGreaterThan(20);
    expect(await page.locator("#articles .article-card").count()).toBeGreaterThan(0);
    // The stat is generated from the data file. It counts up on load, so wait for it to settle.
    await expect(page.locator('[data-build="leak-count"]')).toHaveText(`${await leaks.count()}+`);
    expect(errors).toEqual([]);
  });

  test("My Articles has no share buttons", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("#articles .share-button-icon")).toHaveCount(0);
  });

  test("leaked product cards expand to show their articles", async ({ page }) => {
    await page.goto("/");
    const card = page.locator("#leaks .article-card").first();
    const face = card.locator(":scope > a");
    await expect(face).toHaveAttribute("aria-expanded", "false");
    await card.scrollIntoViewIfNeeded();
    await face.click();
    await expect(face).toHaveAttribute("aria-expanded", "true");
    await expect(card.locator(".article-sources a").first()).toBeVisible();
    // Only one card is open at a time.
    const second = page.locator("#leaks .article-card").nth(1);
    await second.locator(":scope > a").click();
    await expect(face).toHaveAttribute("aria-expanded", "false");
  });

  test("leaked products are listed newest first", async ({ page }) => {
    await page.goto("/");
    const dates = await page.locator("#leaks .article-card").evaluateAll(cards =>
      cards.map(card => card.querySelector(".article-sources a").getAttribute("href").match(/\/(\d{4}\/\d{2}\/\d{2})\//)[1])
    );
    expect(dates).toEqual([...dates].sort().reverse());
  });

  test("work cards expand with the shared chevron", async ({ page }) => {
    await page.goto("/");
    const toggle = page.locator(".work-card .details-toggle").first();
    await toggle.scrollIntoViewIfNeeded();
    await expect(toggle.locator("svg")).toHaveCount(1);
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(page.locator(".work-card.expanded .role").first()).toBeVisible();
  });
});

test.describe("mcu tracker", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/mcu/");
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await expect(page.locator("#list .mcu-card").first()).toBeVisible();
  });

  const remaining = page => page.locator("#stat-time-remaining").textContent();

  test("loads without errors", async ({ page }) => {
    const errors = trackErrors(page);
    await page.reload();
    await expect(page.locator("#list .mcu-card").first()).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("select, hide, undo and restore", async ({ page }) => {
    const before = await remaining(page);
    await page.locator("#selectModeBtn").click();
    await page.locator("#list .mcu-card").first().click();
    await expect(page.locator("#selectionCount")).toHaveText("1 selected");
    await page.locator("#hideSelectedBtn").click();

    await expect(page.locator("#watchUndoMessage")).toContainText("hidden");
    await expect(page.locator("#hiddenItemsBtn")).toBeVisible();
    expect(await remaining(page)).not.toBe(before);

    await page.locator("#undoWatchBtn").click();
    await expect(page.locator("#hiddenItemsBtn")).toBeHidden();
    expect(await remaining(page)).toBe(before);

    // Hide again, then restore from the Hidden list.
    await page.locator("#list .mcu-card").first().locator(".hide-btn").click();
    await expect(page.locator("#hiddenItemsBtn")).toBeVisible();
    await page.locator("#hiddenItemsBtn").click();
    await page.locator(".hidden-item-restore").first().click();
    await page.locator(".progress-modal-close").click();
    await expect(page.locator("#hiddenItemsBtn")).toBeHidden();
    expect(await remaining(page)).toBe(before);
  });

  test("whole show selects every episode of that show", async ({ page }) => {
    await page.locator("#search").fill("X-Men '97");
    await page.locator("#selectModeBtn").click();
    await page.locator("#list .mcu-card").first().click();
    await page.locator("#selectShowBtn").click();
    const count = await page.evaluate(() => selectedIds.size);
    const total = await page.evaluate(() => fullData.filter(item => item.show === "X-Men '97").length);
    expect(count).toBe(total);
    expect(total).toBeGreaterThan(1);
  });

  test("hidden titles survive export/import and share links", async ({ page }) => {
    await page.locator("#list .mcu-card").first().locator(".hide-btn").click();
    await expect(page.locator("#hiddenItemsBtn")).toBeVisible();

    await page.locator("#exportProgressBtn, #resetProgressBtn").first().waitFor({ state: "attached" });
    const code = await page.evaluate(() => encodeProgressWithDates());
    const share = await page.evaluate(() => encodeProgress());

    // Export code round trip.
    await page.evaluate(() => { localStorage.clear(); });
    await page.reload();
    await expect(page.locator("#hiddenItemsBtn")).toBeHidden();
    expect(await page.evaluate(c => decodeProgressWithDates(c), code)).toBe(true);
    await page.reload();
    await expect(page.locator("#hiddenItemsBtn")).toBeVisible();

    // The versioned Share code also restores the hidden selection.
    await page.evaluate(() => { localStorage.clear(); });
    await page.reload();
    expect(await page.evaluate(c => decodeProgress(c), share)).toBe(true);
    await page.reload();
    await expect(page.locator("#hiddenItemsBtn")).toBeVisible();
    const legacy = await page.evaluate(() => {
      const size = Math.ceil(fullData.length / 8);
      return btoa(String.fromCharCode(...new Uint8Array(size)));
    });
    await page.goto(`/mcu/?progress=${encodeURIComponent(legacy)}`);
    await expect(page.locator("#sharedProgressDesc")).toContainText("older progress code");
    await expect(page.locator("#viewSharedBtn")).toBeDisabled();
    await expect(page.locator("#importSharedBtn")).toBeDisabled();
    expect(await page.evaluate(c => decodeProgress(c), legacy)).toBe(false);
  });

  test("Share button preserves IDs across catalog changes without touching View Only progress", async ({ page, context }) => {
    const errors = trackErrors(page);
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    const watched = "iron_man_tas_s1_e1";
    const hidden = "iron_man_tas_s1_e2";
    const newId = "future_test_title";
    const catalog = await page.evaluate(() => fullData);
    const fixture = { ...catalog[0], id: newId, title: "Future test title" };
    await page.route("**/mcu/mcu.json", route => route.fulfill({ json: [...catalog, fixture] }));
    await page.evaluate(({ watched, hidden, newId }) => {
      localStorage.setItem("watched_" + watched, "true");
      localStorage.setItem("watched_" + newId, "true");
      localStorage.setItem("hidden_ids", JSON.stringify([hidden]));
    }, { watched, hidden, newId });
    await page.reload();
    await expect(page.locator("#list .mcu-card").first()).toBeVisible();
    await page.locator("#shareProgressBtn").click();
    await expect(page.locator("#shareTooltip")).toHaveText("Link copied!");
    const link = await page.evaluate(() => navigator.clipboard.readText());
    expect(new URL(link).searchParams.get("progress")).toMatch(/^mcu1\./);
    expect(link.length).toBeLessThan(480);

    // The recipient has their own progress and a differently ordered catalog.
    await page.evaluate(hidden => {
      localStorage.clear();
      localStorage.setItem("watched_" + hidden, "true");
    }, hidden);
    await page.unroute("**/mcu/mcu.json");
    await page.route("**/mcu/mcu.json", route => route.fulfill({ json: [fixture, ...catalog.slice().reverse()] }));
    await page.goto(link);
    await expect(page.locator("#viewSharedBtn")).toBeEnabled();
    await page.locator("#viewSharedBtn").click();
    await expect(page.locator("#sharedProgressBanner")).toBeVisible();
    expect(await page.evaluate(({ watched, hidden, newId }) =>
      sharedView.ids.has(watched) && sharedView.ids.has(newId) && sharedView.hidden.has(hidden)
      && localStorage.getItem("watched_" + hidden) === "true"
      && localStorage.getItem("watched_" + watched) === null,
    { watched, hidden, newId })).toBe(true);

    await page.reload();
    await page.locator("#sharedProgressImportBtn").click();
    expect(await page.evaluate(({ watched, hidden, newId }) => [
      localStorage.getItem("watched_" + watched),
      localStorage.getItem("watched_" + newId),
      localStorage.getItem("watched_" + hidden),
      JSON.parse(localStorage.getItem("hidden_ids"))
    ], { watched, hidden, newId })).toEqual(["true", "true", null, [hidden]]);

    await page.unroute("**/mcu/mcu.json");
    await page.goto(link);
    await expect(page.locator("#sharedProgressDesc")).toContainText("Some titles are missing");
    await expect(page.locator("#importSharedBtn")).toBeDisabled();
    await page.locator("#viewSharedBtn").click();
    await expect(page.locator("#sharedProgressImportBtn")).toBeDisabled();
    expect(errors).toEqual([]);
  });

  test("next up marks the next title watched", async ({ page }) => {
    const panel = page.locator("#nextUp");
    await expect(panel).toBeVisible();
    const first = await page.locator("#nextUpTitle").textContent();
    await page.locator("#nextUpWatchBtn").click();
    await expect(page.locator("#nextUpTitle")).not.toHaveText(first);
  });

  test("progress by studio lists studios", async ({ page }) => {
    await page.locator("#studioProgress > summary").click();
    expect(await page.locator(".studio-row").count()).toBeGreaterThan(1);
  });
});
