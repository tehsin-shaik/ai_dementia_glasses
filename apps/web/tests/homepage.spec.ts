import { expect, test } from "@playwright/test";

test("the homepage shows the hero, the seven modules with honest labels, and the exploded view", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Memory,");
  await expect(page.getByRole("link", { name: "Try the demo" })).toHaveAttribute("href", "/app");

  const modules = page.locator("#modules .mc-window");
  await expect(modules).toHaveCount(7);
  await expect(page.locator("#modules .mc-tag-simulated")).toHaveCount(1);
  await expect(page.locator("#modules .mc-tag-simulated")).toHaveText("Simulated device");
  await expect(page.locator("#modules")).toContainText("Not fall detection");

  await expect(page.locator("#inside .mc-part-list li")).toHaveCount(8);
  await expect(page.locator("#inside")).toContainText("Inside MemoryCue.");
  await expect(page.locator(".mc-footer")).toContainText("not a medical device");
});

test("the homepage is readable without WebGL output and on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.getByRole("button", { name: "Menu" }).click();
  await expect(page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Caregivers" })).toBeVisible();
});
