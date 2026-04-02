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
  expect(workspaceMatch?.[2]).toBeTruthy();

  return {
    workspaceId: workspaceMatch![1],
    documentId: workspaceMatch![2],
    noteUrl: page.url(),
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
      role: "editor",
    },
  });

  expect(response.ok()).toBeTruthy();

  const payload = (await response.json()) as {
    inviteUrl: string;
  };

  return payload.inviteUrl;
}

test("syncs note body changes between two workspace members in separate browsers", async ({
  page,
  browser,
}) => {
  const ownerEmail = "playwright-collab-owner@memora.app";
  const teammateEmail = "playwright-collab-teammate@memora.app";
  const workspaceName = "Playwright Collaboration Team";

  await signInWithMockCallback(page, ownerEmail);
  const { workspaceId, noteUrl } = await createTeamWorkspace(page, workspaceName);
  const inviteUrl = await createMockWorkspaceInvite(page, workspaceId, teammateEmail);
  const invitePath = new URL(inviteUrl).pathname;
  const teammateContext = await browser.newContext();
  const teammatePage = await teammateContext.newPage();

  await teammatePage.goto(inviteUrl);
  await expect(
    teammatePage.getByRole("heading", { name: `Join ${workspaceName}` }),
  ).toBeVisible();

  await signInWithMockCallback(teammatePage, teammateEmail, invitePath);
  await teammatePage.getByRole("button", { name: "Accept invite" }).click();
  await expect(teammatePage).toHaveURL(/\/app\/.+\/notes\/.+/);

  await page.goto(noteUrl);
  await teammatePage.goto(noteUrl);

  const ownerEditor = page.locator(".tiptap").first();
  const teammateEditor = teammatePage.locator(".tiptap").first();
  const syncedText = "Realtime collaboration smoke";

  await expect(ownerEditor).toBeVisible();
  await expect(teammateEditor).toBeVisible();

  await ownerEditor.click();
  await page.keyboard.type(syncedText);

  await expect.poll(async () => {
    return teammateEditor.innerText();
  }).toContain(syncedText);

  await teammateContext.close();
});
