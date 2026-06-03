import { test, expect } from "@playwright/test";

test("full user flow", async ({ page }) => {
  await page.goto("/signup");

  // Signup
  await page.fill('input[type="email"]', `e2e-${Date.now()}@example.com`);
  await page.fill('input[type="password"]', "password123");
  await page.click('button:has-text("Sign Up")');
  await page.waitForURL("/");
});
