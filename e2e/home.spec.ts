import { expect, test } from "@playwright/test";

test("home page shows the search form", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Find work that");
  await expect(page.getByPlaceholder("e.g. Business Analyst, QA Engineer")).toBeVisible();
});
