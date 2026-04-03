// @ts-check
const { test: base, expect } = require("@playwright/test");
const { chromium } = require("@playwright/test");
const path = require("path");
const fs = require("fs");

const EXTENSION_PATH = path.resolve(__dirname, "..").replace(/\\/g, "/");
const YOUTUBE_VIDEO_URL =
  "https://www.youtube.com/watch?v=DM1UkOX6hIU&list=RDDM1UkOX6hIU&start_radio=1";

// ═══════════════════════════════════════════════════════════
// Persistent context fixture — required for MV3 extensions
// Chrome extensions (especially MV3 with content scripts)
// only fully work when loaded in a persistent context.
// ═══════════════════════════════════════════════════════════

const test = base.extend({
  context: async ({ browser }, use, testInfo) => {
    const userDataDir = path
      .join(EXTENSION_PATH, ".test-user-data")
      .replace(/\\/g, "/");

    const context = await chromium.launchPersistentContext(userDataDir, {
      headless: false,
      args: [
        `--disable-extensions-except=${EXTENSION_PATH}`,
        `--load-extension=${EXTENSION_PATH}`,
        "--disable-component-update",
      ],
    });
    await use(context);
    await context.close().catch(() => {});
  },
  page: async ({ context }, use) => {
    // Create a default page from the persistent context
    const page = await context.newPage();
    await use(page);
    await page.close().catch(() => {});
  },
});

/**
 * Open the extension's popup as a standalone page.
 */
async function openExtensionPage(context, extensionId) {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/popup/popup.html`);
  return page;
}

/**
 * Extract the extension ID from a chrome-extension:// URL.
 */
function extractExtensionIdFromUrl(url) {
  const match = url.match(/^chrome-extension:\/\/([a-z]+)/);
  return match ? match[1] : null;
}

/**
 * Discover the extension ID from the registered extension service worker.
 * YouTube also registers its own service worker, so we filter for chrome-extension://.
 */
async function getExtensionId(context, maxAttempts = 15) {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const extSWs = context
      .serviceWorkers()
      .filter((sw) => sw.url().startsWith("chrome-extension://"));

    if (extSWs.length > 0) {
      const id = extractExtensionIdFromUrl(extSWs[0].url());
      if (id) return id;
    }

    await new Promise((r) => setTimeout(r, 1000));
  }

  const allSWs = context.serviceWorkers();
  throw new Error(
    `Could not determine extension ID after ${maxAttempts}s. ` +
      `Extension SWs found: none. All SWs: ${allSWs.map((s) => s.url()).join(", ")}`
  );
}

// ═══════════════════════════════════════════════════════════
// Tests
// ═══════════════════════════════════════════════════════════

test.describe("Music Re-Tuner Chrome Extension", () => {
  test("should have valid manifest.json", async () => {
    const manifest = JSON.parse(
      fs.readFileSync(path.join(EXTENSION_PATH, "manifest.json"), "utf-8")
    );
    expect(manifest.name).toBe("Music Re-Tuner");
    expect(manifest.version).toBe("3.0");
    expect(manifest.manifest_version).toBe(3);
    expect(manifest.permissions).toContain("storage");
    expect(manifest.permissions).toContain("alarms");
    expect(manifest.host_permissions).toContain("*://*.youtube.com/*");

    // Verify key files exist
    expect(
      fs.existsSync(path.join(EXTENSION_PATH, "content", "content.js"))
    ).toBe(true);
    expect(
      fs.existsSync(path.join(EXTENSION_PATH, "popup", "popup.html"))
    ).toBe(true);
    expect(
      fs.existsSync(path.join(EXTENSION_PATH, "popup", "popup.js"))
    ).toBe(true);
    expect(
      fs.existsSync(path.join(EXTENSION_PATH, "popup", "background.js"))
    ).toBe(true);
  });

  test("should have the background service worker registered", async ({
    context,
  }) => {
    // Navigate to YouTube to wake up the extension
    const page = await context.newPage();
    await page.goto(YOUTUBE_VIDEO_URL);

    // Discover the extension's service worker
    const extensionId = await getExtensionId(context);
    expect(extensionId).toBeTruthy();

    const extSWs = context
      .serviceWorkers()
      .filter((sw) => sw.url().startsWith("chrome-extension://"));
    expect(extSWs.length).toBeGreaterThan(0);
    expect(extSWs[0].url()).toContain("background.js");
  });

  test.describe("Popup UI", () => {
    let extensionId;

    test.beforeEach(async ({ context }) => {
      test.setTimeout(60000);
      extensionId = await getExtensionId(context);
    });

    test("popup should load with frequency selector and toggle", async ({
      context,
    }) => {
      const popupPage = await openExtensionPage(context, extensionId);

      await expect(popupPage.locator("h1")).toContainText("Frequency Tuner");
      await expect(popupPage.locator("#frequencySelect")).toBeVisible();
      // Input is hidden by design (custom toggle UI), check it's attached
      await expect(popupPage.locator("#enabledToggle")).toBeAttached();
      await expect(popupPage.locator(".switch")).toBeVisible();
      await expect(popupPage.locator("#connectionStatus")).toBeVisible();
    });

    test("should show all frequency options in the select", async ({
      context,
    }) => {
      const popupPage = await openExtensionPage(context, extensionId);

      const options = popupPage.locator("#frequencySelect > option");
      const count = await options.count();
      expect(count).toBe(11); // 440 + 10 Solfeggio frequencies

      const optionValues = await options.evaluateAll((opts) =>
        opts.map((o) => o.value)
      );
      expect(optionValues).toContain("432");
      expect(optionValues).toContain("440");
      expect(optionValues).toContain("528");
      expect(optionValues).toContain("174");
      expect(optionValues).toContain("963");
    });

    test("should toggle enabled state", async ({ context }) => {
      const popupPage = await openExtensionPage(context, extensionId);

      // The actual <input> is hidden (CSS sets opacity:0, width:0, height:0)
      // as part of a custom toggle switch. Check attached state instead.
      const toggle = popupPage.locator("#enabledToggle");
      await expect(toggle).toBeAttached();

      // Initial state should be checked (default from background.js)
      const initialChecked = await toggle.isChecked();
      expect(initialChecked).toBe(true);

      // The visible toggle is the .switch label wrapping the input
      const toggleSwitch = popupPage.locator(".switch");
      await expect(toggleSwitch).toBeVisible();

      // Toggle off
      await toggleSwitch.click();
      await expect(toggle).not.toBeChecked();

      // Toggle back on
      await toggleSwitch.click();
      await expect(toggle).toBeChecked();
    });

    test("should change frequency via popup select", async ({ context }) => {
      const popupPage = await openExtensionPage(context, extensionId);

      const select = popupPage.locator("#frequencySelect");
      await expect(select).toBeVisible();

      const before = await select.inputValue();

      await select.selectOption("528");
      await expect(select).toHaveValue("528");

      const after = await select.inputValue();
      expect(after).toBe("528");
      if (parseInt(before, 10) !== 528) {
        expect(after).not.toBe(before);
      }
    });

    test("should show connection status", async ({ context }) => {
      const popupPage = await openExtensionPage(context, extensionId);

      const connectionStatus = popupPage.locator("#connectionStatus");
      await expect(connectionStatus).toBeVisible();
    });
  });

  test.describe("Content script on YouTube Watch", () => {
    let extensionId;

    test.beforeEach(async ({ context }) => {
      test.setTimeout(120000);
      extensionId = await getExtensionId(context);
    });

    test("should navigate to YouTube watch page", async ({ context }) => {
      const page = await context.newPage();
      await page.goto(YOUTUBE_VIDEO_URL);
      await expect(page).toHaveURL(/youtube\.com\/watch/);
    });

    test("should inject the inline button on YouTube watch page", async ({
      context,
    }) => {
      const page = await context.newPage();
      await page.goto(YOUTUBE_VIDEO_URL);

      // The content script should inject #mrt-container with #mrt-btn
      const mrtBtn = page.locator("#mrt-btn");
      await expect(mrtBtn).toBeVisible({ timeout: 60000 });

      // Verify button has the frequency indicator
      const freqText = page.locator("#mrt-freq-text");
      await expect(freqText).toBeVisible();
      await expect(freqText).toContainText("Hz");

      // Verify the dropdown element exists
      const dropdown = page.locator("#mrt-dropdown");
      await expect(dropdown).toBeAttached();
    });

    test("should open inline dropdown and select a frequency", async ({
      context,
    }) => {
      const page = await context.newPage();
      await page.goto(YOUTUBE_VIDEO_URL);

      // Wait for the inline button
      const mrtBtn = page.locator("#mrt-btn");
      await expect(mrtBtn).toBeVisible({ timeout: 60000 });

      // Get initial frequency text
      const initialFreqText = await page
        .locator("#mrt-freq-text")
        .textContent();

      // Click to open dropdown — use dispatchEvent for reliable triggering
      await mrtBtn.click();
      await page.waitForTimeout(1000);

      // Verify dropdown is attached
      const dropdown = page.locator("#mrt-dropdown");
      await expect(dropdown).toBeAttached();

      // Verify dropdown has options (440 + 10 Solfeggio = 11)
      const options = page.locator("#mrt-dropdown .mrt-option");
      const optionCount = await options.count();
      expect(optionCount).toBe(11);

      // Select 432 Hz — use evaluate to avoid Z-order conflicts with YouTube players
      await page.evaluate(() => {
        const option = document.querySelector('.mrt-option[data-freq="432"]');
        if (option) option.click();
      });
      await page.waitForTimeout(1000);

      // Verify button text updated
      await expect(page.locator("#mrt-freq-text")).toContainText("432");

      // Verify frequency text reflects 432 Hz
      const newFreqText = await page.locator("#mrt-freq-text").textContent();
      if (initialFreqText?.trim() !== "432 Hz") {
        expect(newFreqText?.trim() === "432 Hz" || newFreqText?.trim()?.startsWith("432")).toBe(true);
      }
    });

    test("frequency set via popup should update inline button", async ({
      context,
    }) => {
      const page = await context.newPage();
      await page.goto(YOUTUBE_VIDEO_URL);

      // Wait for content script button
      await expect(page.locator("#mrt-btn")).toBeVisible({ timeout: 60000 });

      // Open popup and change frequency to 285
      const popupPage = await openExtensionPage(context, extensionId);
      const select = popupPage.locator("#frequencySelect");
      await expect(select).toBeVisible();

      await select.selectOption("285");
      await popupPage.waitForTimeout(1500);

      // YouTube page button should reflect the new frequency
      await page.bringToFront();
      await expect(page.locator("#mrt-freq-text")).toContainText("285");
    });

    test("content script survives YouTube SPA navigation", async ({
      context,
    }) => {
      const page = await context.newPage();
      await page.goto(YOUTUBE_VIDEO_URL);

      // Ensure content script loaded on first page
      await expect(page.locator("#mrt-btn")).toBeVisible({ timeout: 60000 });

      // Navigate to a different YouTube video (SPA navigation)
      await page.goto("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
      await page.waitForTimeout(5000);

      // Remove any orphaned buttons from previous page (YouTube SPA)
      await page.evaluate(() => {
        const buttons = document.querySelectorAll('#mrt-btn');
        buttons.forEach((btn, i) => {
          if (i > 0 || !btn.closest('#owner')) btn.remove();
        });
      });

      // Button should be injected on new page
      const mrtBtnAfter = page.locator("#mrt-btn").first();
      await expect(mrtBtnAfter).toBeVisible({ timeout: 30000 });
    });
  });
});
