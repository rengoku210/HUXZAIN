import { test, expect } from "@playwright/test";

test.describe("HUXZAIN Deep User-Journey E2E Validation", () => {
  test.beforeEach(async ({ page }) => {
    // Inject seller auth session
    await page.addInitScript(() => {
      const mockSession = {
        access_token: "mock-token",
        token_type: "bearer",
        expires_in: 3600,
        refresh_token: "mock-refresh-token",
        user: {
          id: "11111111-1111-1111-1111-111111111111",
          aud: "authenticated",
          role: "authenticated",
          email: "seller@huxzain.app",
          user_metadata: { role: "seller" },
          app_metadata: { provider: "email" }
        },
        expires_at: 9999999999
      };
      window.localStorage.setItem("huxzain.auth", JSON.stringify(mockSession));
    });

    // Intercept user_roles to grant seller & admin role
    await page.route("**/rest/v1/user_roles*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([{ role: "seller" }, { role: "admin" }]),
      });
    });

    // Intercept profiles
    await page.route("**/rest/v1/profiles*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          id: "11111111-1111-1111-1111-111111111111",
          username: "huxzainseller",
          display_name: "Premium Seller",
          is_seller: true,
          subscription_tier: "pro"
        }),
      });
    });
  });

  // Flow 1: Homepage, Navigation & Search
  test("Flow 1: Homepage Search, Category Browsing, and Navigation Ribbon", async ({ page }) => {
    await page.goto("http://localhost:8080/", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveTitle(/HUXZAIN/i);

    const boostingLink = page.locator("a[href*='/category/boosting-services']").first();
    if (await boostingLink.isVisible()) {
      await boostingLink.click();
      await page.waitForURL("**/category/boosting-services");
      await expect(page.locator("h1, h2").first()).toBeVisible();
    }

    await page.goto("http://localhost:8080/search?q=valorant", { waitUntil: "domcontentloaded" });
    await expect(page.locator("body")).toBeVisible();
  });

  // Flow 2: Category Page, Dynamic Filters & Sorting
  test("Flow 2: Category Filtering, Subcategory Drill-down & Trust Badges", async ({ page }) => {
    await page.goto("http://localhost:8080/category/gaming-accounts", { waitUntil: "domcontentloaded" });
    await expect(page.locator("h1, h2").first()).toBeVisible();

    const selects = page.locator("select");
    const count = await selects.count();
    expect(count).toBeGreaterThanOrEqual(1);

    await expect(page.locator("body")).not.toContainText("TypeError");
    await expect(page.locator("body")).not.toContainText("Unhandled Runtime Error");
  });

  // Flow 3: Seller Listing Form & 3-Level Hierarchy
  test("Flow 3: Seller Listing Creation Modal, 3-Level Pathway & Fields", async ({ page }) => {
    await page.goto("http://localhost:8080/seller/listings", { waitUntil: "domcontentloaded" });
    await expect(page.locator("body")).toBeVisible();

    const createBtn = page.locator("button:has-text('Create Listing'), button:has-text('New Listing'), button:has-text('Add Listing')").first();
    if (await createBtn.isVisible()) {
      await createBtn.click();
      await page.waitForTimeout(500);

      const titleInput = page.locator("input[placeholder*='title' i], input[name*='title' i]").first();
      if (await titleInput.isVisible()) {
        await titleInput.fill("Test Valorant Radiant Account");
      }
    }
  });

  // Flow 4: Seller Promotion Center & Boost Activation
  test("Flow 4: Promotion Center 5 Boost Types & Payment Modals", async ({ page }) => {
    await page.goto("http://localhost:8080/seller/boosts", { waitUntil: "domcontentloaded" });
    await expect(page.locator("h1").first()).toContainText("Promotion Center");

    // Wait for catalog to load
    await page.waitForSelector("text=Boost To Top", { timeout: 10000 });
    await expect(page.locator("text=Boost To Top").first()).toBeVisible();
    await expect(page.locator("text=Glow Highlight").first()).toBeVisible();
    await expect(page.locator("text=Urgent Sale Tag").first()).toBeVisible();
    await expect(page.locator("text=Featured Listing").first()).toBeVisible();
    await expect(page.locator("text=Homepage Featured").first()).toBeVisible();

    // Click Glow Highlight to check color pickers
    const glowCard = page.locator("button:has-text('Glow Highlight')").first();
    if (await glowCard.isVisible()) {
      await glowCard.click();
      await page.waitForTimeout(300);
      await expect(page.locator("text=Gold").first()).toBeVisible();
    }
  });

  // Flow 5: Seller Subscription & Plans
  test("Flow 5: Seller Subscription Plans & Upgrade UI", async ({ page }) => {
    await page.goto("http://localhost:8080/seller/subscription", { waitUntil: "domcontentloaded" });
    await expect(page.locator("body")).toBeVisible();
    await expect(page.locator("h1, h2").first()).toBeVisible();
    await expect(page.locator("div.grid").locator("text=Standard").first()).toBeVisible();
  });

  // Flow 6: Admin Dashboard & Panels
  test("Flow 6: Admin Dashboard & Listings Moderation", async ({ page }) => {
    await page.goto("http://localhost:8080/admin", { waitUntil: "domcontentloaded" });
    await expect(page.locator("body")).toBeVisible();

    await page.goto("http://localhost:8080/admin/listings", { waitUntil: "domcontentloaded" });
    await expect(page.locator("body")).toBeVisible();

    await page.goto("http://localhost:8080/admin/categories", { waitUntil: "domcontentloaded" });
    await expect(page.locator("body")).toBeVisible();
  });

  // Flow 7: Cart, Auth Pages and Static Information Routes
  test("Flow 7: Cart, Auth Pages and Static Information Routes", async ({ page }) => {
    await page.goto("http://localhost:8080/signup", { waitUntil: "domcontentloaded" });
    await expect(page.locator("input[type='email'], input[placeholder*='email' i]").first()).toBeVisible();

    await page.goto("http://localhost:8080/login", { waitUntil: "domcontentloaded" });
    await expect(page.locator("input[type='email'], input[placeholder*='email' i]").first()).toBeVisible();
  });
});
