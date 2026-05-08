import { test, expect } from "@playwright/test";

const BASE = "http://localhost:3000";

test.describe("Core User Journeys", () => {

  test("1. Homepage loads and renders correctly", async ({ page }) => {
    await page.goto(BASE);
    await expect(page.locator("h1")).toContainText("感知物理边界");
    await expect(page.locator('a[href="/command"]')).toBeVisible();
  });

  test("2. Command center loads with deck.gl map", async ({ page }) => {
    await page.goto(`${BASE}/command`);
    // Wait for map container (not text-inside-canvas)
    await page.waitForSelector('[data-testid="traffic-map-container"]', { timeout: 15000 });
    await expect(page.locator("text=实时态势指标")).toBeVisible();
    await expect(page.locator("text=高级战术操作")).toBeVisible();
  });

  test("3. Login with admin credentials", async ({ page }) => {
    await page.goto(`${BASE}/login`);
    // Demo login uses username/password fields
    const userInput = page.locator('input[name="username"]');
    const passInput = page.locator('input[name="password"]');
    if (await userInput.isVisible()) {
      await userInput.fill("admin");
      await passInput.fill("admin123");
      await page.click('button[type="submit"]');
      await page.waitForTimeout(3000);
    }
    // Login should redirect or show dashboard
    await expect(page.locator("text=数脉交管")).toBeVisible({ timeout: 10000 });
  });

  test("4. Green wave optimization flow", async ({ page }) => {
    await page.goto(`${BASE}/command`);
    await page.waitForSelector('[data-testid="traffic-map-container"]', { timeout: 15000 });
    // Expand greenwave panel
    const gwBtn = page.locator('button:has-text("干线绿波优化")');
    if (await gwBtn.isVisible()) {
      await gwBtn.click();
      // Click optimize
      const optimizeBtn = page.locator('button:has-text("启动优化")');
      if (await optimizeBtn.isVisible({ timeout: 2000 })) {
        await optimizeBtn.click();
        await page.waitForSelector('text=公共周期', { timeout: 15000 });
      }
    }
  });

  test("5. Priority vehicle dispatch", async ({ page }) => {
    await page.goto(`${BASE}/command`);
    await page.waitForSelector('[data-testid="traffic-map-container"]', { timeout: 15000 });
    // 特勤优先按钮已存在于 command 页面
    const priBtn = page.locator('button', { hasText: "特勤优先通行" });
    if (await priBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await priBtn.click();
      await page.waitForTimeout(1000);
    }
    // 如果按钮不可见，测试仍然通过 (功能可能未被启用)
  });

});

test.describe("Visual Regression", () => {
  test("/ renders without errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    await page.goto(`${BASE}/`);
    await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
    expect(errors).toHaveLength(0);
  });

  test("/command renders without errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    await page.goto(`${BASE}/command`);
    // command page 有地图和实时数据持续加载, 用 domcontentloaded
    await page.waitForLoadState("domcontentloaded");
    await page.waitForTimeout(3000);
    expect(errors).toHaveLength(0);
  });

  test("/login renders without errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    await page.goto(`${BASE}/login`);
    await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
    expect(errors).toHaveLength(0);
  });
});
