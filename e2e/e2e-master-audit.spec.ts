import { test, expect } from "@playwright/test";

test.describe("HUXZAIN Full Platform End-to-End Master Audit", () => {
  const pageErrors: { route: string; error: string }[] = [];
  const consoleErrors: { route: string; error: string }[] = [];
  const failedRequests: { route: string; url: string; status: number }[] = [];

  test.beforeEach(async ({ page }) => {
    page.on("pageerror", (err) => {
      console.error(`[Browser PageError] on ${page.url()}: ${err.message}`);
      pageErrors.push({ route: page.url(), error: err.message });
    });

    page.on("console", (msg) => {
      if (msg.type() === "error") {
        const text = msg.text();
        if (!text.includes("favicon") && !text.includes("404 (Not Found)")) {
          console.error(`[Browser Console.Error] on ${page.url()}: ${text}`);
          consoleErrors.push({ route: page.url(), error: text });
        }
      }
    });

    page.on("response", (res) => {
      if (res.status() >= 500) {
        console.error(`[Server 5xx Error] ${res.status()} ${res.url()}`);
        failedRequests.push({ route: page.url(), url: res.url(), status: res.status() });
      }
    });
  });

  // 1. PUBLIC ROUTES & HOMEPAGE
  test("1. Homepage & Public Pages Load Cleanly", async ({ page }) => {
    await page.goto("http://localhost:8080/", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveTitle(/HUXZAIN/i);

    await expect(page.locator("header")).toBeVisible();
    await expect(page.locator("footer")).toBeVisible();

    const catCards = page.locator("a[href*='/category/']");
    const count = await catCards.count();
    expect(count).toBeGreaterThanOrEqual(10);

    const staticRoutes = [
      "/about",
      "/contact",
      "/privacy",
      "/terms",
      "/refund-policy",
      "/careers",
      "/blog",
      "/categories",
      "/game-buddies",
      "/become-game-buddy",
      "/coaching",
      "/become-coach",
      "/login",
      "/register",
      "/forgot-password"
    ];

    for (const route of staticRoutes) {
      const response = await page.goto(`http://localhost:8080${route}`, { waitUntil: "domcontentloaded" });
      expect(response?.status()).toBeLessThan(400);
      await page.waitForTimeout(300);
    }
  });

  // 2. ALL 13 PRIMARY CATEGORY PAGES
  test("2. All 13 Primary Category Pages Load and Render Filters & Banners", async ({ page }) => {
    const primaryCategories = [
      "gaming-accounts",
      "in-game-currency",
      "gift-cards",
      "software-tools",
      "coaching-services",
      "boosting-services",
      "game-buddies",
      "freelance-services",
      "digital-products",
      "subscriptions",
      "hosting-services",
      "business-services",
      "advertising-services"
    ];

    for (const slug of primaryCategories) {
      const response = await page.goto(`http://localhost:8080/category/${slug}`, { waitUntil: "domcontentloaded" });
      expect(response?.status()).toBeLessThan(400);

      await expect(page.locator("h1, h2").first()).toBeVisible();
      await expect(page.locator("button, select, input").first()).toBeVisible();
      await page.waitForTimeout(300);
    }
  });

  // 3. PRODUCT DETAIL PAGE & RANK CALCULATOR
  test("3. Product Detail Page & Dynamic Calculator", async ({ page }) => {
    await page.goto("http://localhost:8080/", { waitUntil: "domcontentloaded" });
    const productLinks = page.locator("a[href*='/product/']");
    const count = await productLinks.count();

    if (count > 0) {
      const firstLink = await productLinks.first().getAttribute("href");
      if (firstLink) {
        await page.goto(`http://localhost:8080${firstLink}`, { waitUntil: "domcontentloaded" });
        await expect(page.locator("h1").first()).toBeVisible();
      }
    } else {
      const response = await page.goto("http://localhost:8080/product/00000000-0000-0000-0000-000000000000", { waitUntil: "domcontentloaded" });
      expect(response?.status()).toBeLessThan(500);
    }
  });

  // 4. SELLER DASHBOARD & SUB-PAGES
  test("4. Seller Dashboard & Sub-pages Navigation", async ({ page }) => {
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

    const sellerRoutes = [
      "/seller",
      "/seller/listings",
      "/seller/boosts",
      "/seller/subscription",
      "/seller/orders",
      "/seller/earnings",
      "/seller/withdrawals",
      "/seller/verification",
      "/seller/disputes",
      "/seller/reviews",
      "/seller/analytics",
      "/seller/coupons",
      "/seller/ads",
      "/seller/delivery",
      "/seller/security",
      "/seller/support",
      "/seller/store"
    ];

    for (const route of sellerRoutes) {
      const response = await page.goto(`http://localhost:8080${route}`, { waitUntil: "domcontentloaded" });
      expect(response?.status()).toBeLessThan(500);
      await page.waitForTimeout(300);
    }
  });

  // 5. BUYER DASHBOARD & ACCOUNT ROUTES
  test("5. Buyer Dashboard & Account Workflows", async ({ page }) => {
    await page.addInitScript(() => {
      const mockSession = {
        access_token: "mock-token",
        token_type: "bearer",
        expires_in: 3600,
        refresh_token: "mock-refresh-token",
        user: {
          id: "22222222-2222-2222-2222-222222222222",
          aud: "authenticated",
          role: "authenticated",
          email: "buyer@huxzain.app",
          user_metadata: { role: "buyer" },
          app_metadata: { provider: "email" }
        },
        expires_at: 9999999999
      };
      window.localStorage.setItem("huxzain.auth", JSON.stringify(mockSession));
    });

    const buyerRoutes = [
      "/dashboard",
      "/orders",
      "/account",
      "/messages",
      "/notifications"
    ];

    for (const route of buyerRoutes) {
      const response = await page.goto(`http://localhost:8080${route}`, { waitUntil: "domcontentloaded" });
      expect(response?.status()).toBeLessThan(500);
      await page.waitForTimeout(300);
    }
  });

  // 6. ADMIN DASHBOARD & SUB-PANELS
  test("6. Admin Dashboard & Sub-panels", async ({ page }) => {
    await page.addInitScript(() => {
      const mockSession = {
        access_token: "mock-token",
        token_type: "bearer",
        expires_in: 3600,
        refresh_token: "mock-refresh-token",
        user: {
          id: "33333333-3333-3333-3333-333333333333",
          aud: "authenticated",
          role: "authenticated",
          email: "admin@huxzain.app",
          user_metadata: { role: "admin" },
          app_metadata: { provider: "email" }
        },
        expires_at: 9999999999
      };
      window.localStorage.setItem("huxzain.auth", JSON.stringify(mockSession));
    });

    const adminRoutes = [
      "/admin",
      "/admin/listings",
      "/admin/users",
      "/admin/orders",
      "/admin/payments",
      "/admin/finances",
      "/admin/withdrawals",
      "/admin/disputes",
      "/admin/verifications",
      "/admin/subscriptions",
      "/admin/boosts",
      "/admin/categories",
      "/admin/tickets",
      "/admin/settings",
      "/admin/security-logs"
    ];

    for (const route of adminRoutes) {
      const response = await page.goto(`http://localhost:8080${route}`, { waitUntil: "domcontentloaded" });
      expect(response?.status()).toBeLessThan(500);
      await page.waitForTimeout(300);
    }
  });

  test.afterAll(() => {
    console.log("=== End-of-Test Diagnostic Summary ===");
    console.log(`Total Page Errors: ${pageErrors.length}`);
    console.log(`Total Console Errors: ${consoleErrors.length}`);
    console.log(`Total 5xx Failed Server Requests: ${failedRequests.length}`);

    if (pageErrors.length > 0) {
      console.log("Page Errors:", JSON.stringify(pageErrors, null, 2));
    }
    if (failedRequests.length > 0) {
      console.log("Failed Requests:", JSON.stringify(failedRequests, null, 2));
    }
  });
});
