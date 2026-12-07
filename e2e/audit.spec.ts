import { expect, test } from "@playwright/test";

test("runs a real audit, records human decisions, and shows execution evidence", async ({ page }) => {
  await page.goto("/dashboard/audit");
  await expect(page.getByRole("heading", { name: "Operations Audit" })).toBeVisible();
  const response = page.waitForResponse((result) => result.url().endsWith("/api/audit") && result.request().method() === "POST");
  await page.getByRole("button", { name: "Run AI Operations Audit" }).click();
  expect((await response).ok()).toBe(true);
  await expect(page.getByRole("heading", { name: /estimated monthly impact/ })).toBeVisible();
  await expect(page.getByText("Inventory Agent", { exact: true }).first()).toBeVisible();
  await page.getByRole("link", { name: /Approvals/ }).first().click();
  await expect(page.getByRole("heading", { name: "Approvals" })).toBeVisible();
  await page.getByRole("button", { name: "Approve", exact: true }).first().click();
  await expect(page.getByText("approved", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Reject", exact: true }).first().click();
  await expect(page.getByText("rejected", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("approved", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Execution Traces" }).click();
  await expect(page.getByText("read_inventory_snapshot", { exact: true }).first()).toBeVisible();
  await expect(page.getByText(/Read [\d,]+ records/).first()).toBeVisible();
});

test("opens the dashboard and calculator at a mobile viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: "Operations Overview" })).toBeVisible();
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("link", { name: "Business Impact" }).click();
  await expect(page.getByRole("heading", { name: /Business Impact/i, level: 1 })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
