import { expect, test, type Page } from "@playwright/test";

async function signInWithMockCallback(
  page: Page,
  email: string,
  next = "/app",
) {
  await page.goto(
    `/auth/callback?mock_provider=google&mock_email=${encodeURIComponent(
      email,
    )}&next=${encodeURIComponent(next)}`,
    {
      waitUntil: "commit",
    },
  );
}

async function createTeamWorkspace(page: Page, workspaceName: string) {
  await page.getByPlaceholder("Product Planning").fill(workspaceName);
  await page.getByRole("button", { name: /^Create$/ }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: workspaceName }),
  ).toBeVisible();

  const workspaceMatch = page.url().match(/\/app\/([^/]+)\/notes\/([^/]+)/);

  expect(workspaceMatch?.[1]).toBeTruthy();

  return {
    workspaceId: workspaceMatch![1],
  };
}

async function createMockWorkspaceInvite(
  page: Page,
  workspaceId: string,
  inviteeEmail: string,
) {
  const response = await page.request.post("/api/e2e/mock/workspace-invites", {
    data: {
      workspaceId,
      email: inviteeEmail,
      role: "viewer",
    },
  });

  expect(response.ok()).toBeTruthy();

  const payload = (await response.json()) as {
    inviteUrl: string;
  };

  return payload.inviteUrl;
}

test("creates a team workspace and switches between personal and team views", async ({
  page,
}) => {
  const ownerEmail = "playwright-owner-switch@memora.app";
  const teamWorkspaceName = "Playwright Team Switch";

  await signInWithMockCallback(page, ownerEmail);

  await expect(page).toHaveURL(/\/app\/.+\/notes\/.+/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Personal Workspace" }),
  ).toBeVisible();

  await createTeamWorkspace(page, teamWorkspaceName);

  await page.getByRole("link", { name: /Personal Workspace/i }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Personal Workspace" }),
  ).toBeVisible();

  await page.getByRole("link", { name: new RegExp(teamWorkspaceName, "i") }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: teamWorkspaceName }),
  ).toBeVisible();
});

test("accepts a workspace invite from the invite route", async ({
  page,
  browser,
}) => {
  const ownerEmail = "playwright-owner-invite@memora.app";
  const teammateEmail = "playwright-teammate-invite@memora.app";
  const teamWorkspaceName = "Playwright Invite Team";

  await signInWithMockCallback(page, ownerEmail);
  const { workspaceId } = await createTeamWorkspace(page, teamWorkspaceName);
  const inviteUrl = await createMockWorkspaceInvite(
    page,
    workspaceId,
    teammateEmail,
  );
  const invitePath = new URL(inviteUrl).pathname;
  const teammateContext = await browser.newContext();
  const teammatePage = await teammateContext.newPage();

  await teammatePage.goto(inviteUrl);
  await expect(
    teammatePage.getByRole("heading", { name: `Join ${teamWorkspaceName}` }),
  ).toBeVisible();

  await signInWithMockCallback(teammatePage, teammateEmail, invitePath);
  await expect(teammatePage).toHaveURL(/\/invite\/.+/);
  await teammatePage.getByRole("button", { name: "Accept invite" }).click();

  await expect(teammatePage).toHaveURL(/\/app\/.+\/notes\/.+/);
  await expect(
    teammatePage.getByRole("heading", { level: 1, name: teamWorkspaceName }),
  ).toBeVisible();
  await expect(
    teammatePage.getByRole("link", { name: /Personal Workspace/i }),
  ).toBeVisible();

  await teammateContext.close();
});

test("shows a workspace fallback for authenticated non-members", async ({
  page,
  browser,
}) => {
  const ownerEmail = "playwright-owner-outsider@memora.app";
  const outsiderEmail = "playwright-outsider@memora.app";
  const teamWorkspaceName = "Playwright Guarded Team";

  await signInWithMockCallback(page, ownerEmail);
  const { workspaceId } = await createTeamWorkspace(page, teamWorkspaceName);
  const outsiderContext = await browser.newContext();
  const outsiderPage = await outsiderContext.newPage();

  await signInWithMockCallback(outsiderPage, outsiderEmail);
  await outsiderPage.goto(`/app/${workspaceId}`);

  await expect(
    outsiderPage.getByRole("heading", { name: "Workspace not found" }),
  ).toBeVisible();

  await outsiderContext.close();
});
