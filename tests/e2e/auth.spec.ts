import { expect, test } from "@playwright/test";

test("signs up, bootstraps the personal workspace, signs out, and signs back in", async ({
  page,
}) => {
  const email = "playwright-password@memora.app";
  const password = "memora-pass-123";

  await page.goto("/signup");

  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page).toHaveURL(/\/app\/.+\/notes\/.+/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Personal Workspace" }),
  ).toBeVisible();
  await expect(page.getByLabel("Document title")).toBeVisible();

  await page.getByRole("button", { name: "Sign out" }).click();

  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();

  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page).toHaveURL(/\/app\/.+\/notes\/.+/);
  await expect(page.getByText(email)).toBeVisible();
});

test("completes the google auth callback into a personal workspace", async ({
  page,
}) => {
  await page.goto(
    "/auth/callback?mock_provider=google&mock_email=google-user%40memora.app",
  );

  await expect(page).toHaveURL(/\/app\/.+\/notes\/.+/);
  await expect(page.getByText("google-user@memora.app")).toBeVisible();
});

test("requests a magic link and completes the callback into a personal workspace", async ({
  page,
}) => {
  const email = "playwright-magic@memora.app";

  await page.goto("/magic-link");

  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send magic link" }).click();

  await expect(
    page.getByText(
      "Check your inbox for a Memora magic link. Open it on this browser to complete sign-in.",
    ),
  ).toBeVisible();

  await page.goto(
    `/auth/callback?mock_provider=magic-link&mock_email=${encodeURIComponent(email)}`,
  );

  await expect(page).toHaveURL(/\/app\/.+\/notes\/.+/);
  await expect(page.getByText(email)).toBeVisible();
});
