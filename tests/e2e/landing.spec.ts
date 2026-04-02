import { expect, test } from "@playwright/test";

test("shows the public landing page", async ({ page }) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Build one home for notes, docs, and collaborative knowledge.",
    }),
  ).toBeVisible();

  await expect(
    page.getByRole("link", { name: "Start with email/password" }),
  ).toBeVisible();
});
