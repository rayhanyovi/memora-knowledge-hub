import { Buffer } from "node:buffer";

import { expect, test, type Page } from "@playwright/test";

const tinyPng = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9WlH0i8AAAAASUVORK5CYII=",
  "base64",
);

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

async function renameActiveNote(page: Page, title: string) {
  await page.getByLabel("Document title").fill(title);
  await page.getByRole("button", { name: "Save title" }).click();

  await expect.poll(async () => {
    return page.getByLabel("Document title").inputValue();
  }).toBe(title);
}

async function createRootNote(page: Page, title: string) {
  await expect(page.locator("[data-ui-ready='true']")).toBeVisible();
  await page.getByRole("button", { name: "Create note" }).click();
  await expect(page).toHaveURL(/\/app\/.+\/notes\/.+/);
  await expect(page.getByLabel("Document title")).toHaveValue("Untitled");
  await renameActiveNote(page, title);
}

function getActiveRouteParams(page: Page) {
  const match = page.url().match(/\/app\/([^/]+)\/notes\/([^/]+)/);

  expect(match?.[1]).toBeTruthy();
  expect(match?.[2]).toBeTruthy();

  return {
    workspaceId: match![1],
    documentId: match![2],
  };
}

function escapeForRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function uniqueEmail(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.round(Math.random() * 1_000_000)}@memora.app`;
}

async function uploadWorkspaceImage(
  page: Page,
  workspaceId: string,
  documentId: string,
) {
  const response = await page.request.post(
    `/api/workspaces/${workspaceId}/documents/${documentId}/assets`,
    {
      multipart: {
        file: {
          name: "cover.png",
          mimeType: "image/png",
          buffer: tinyPng,
        },
      },
    },
  );

  expect(response.ok()).toBeTruthy();

  return (await response.json()) as {
    path: string;
    src: string;
  };
}

test("uploads a cover image and keeps rendering it after reload", async ({
  page,
}) => {
  await signInWithMockCallback(page, uniqueEmail("playwright-assets-owner"));
  await createRootNote(page, "Asset note");

  const { workspaceId, documentId } = getActiveRouteParams(page);
  const asset = await uploadWorkspaceImage(page, workspaceId, documentId);
  const assetSrcPattern = new RegExp(escapeForRegex(asset.src));

  const assetResponse = await page.request.get(asset.src);
  expect(assetResponse.ok()).toBeTruthy();
  expect(assetResponse.headers()["content-type"]).toContain("image/png");

  await page.getByLabel("Cover image").fill(asset.src);
  await page.getByRole("button", { name: "Save cover" }).click();

  const coverPreview = page.getByTestId("note-cover-preview");
  await expect(coverPreview).toHaveAttribute("style", assetSrcPattern, {
    timeout: 10_000,
  });

  await page.reload();

  await expect(page.getByTestId("note-cover-preview")).toHaveAttribute(
    "style",
    assetSrcPattern,
    {
      timeout: 10_000,
    },
  );
});

test("rejects asset uploads from non-members", async ({ page, browser }) => {
  const ownerEmail = uniqueEmail("playwright-assets-guard-owner");
  const outsiderEmail = uniqueEmail("playwright-assets-guard-outsider");

  await signInWithMockCallback(page, ownerEmail);
  await createRootNote(page, "Guarded asset note");

  const { workspaceId, documentId } = getActiveRouteParams(page);
  const outsiderContext = await browser.newContext();
  const outsiderPage = await outsiderContext.newPage();

  await signInWithMockCallback(outsiderPage, outsiderEmail);

  const response = await outsiderPage.request.post(
    `/api/workspaces/${workspaceId}/documents/${documentId}/assets`,
    {
      multipart: {
        file: {
          name: "cover.png",
          mimeType: "image/png",
          buffer: tinyPng,
        },
      },
    },
  );

  expect(response.status()).toBe(403);
  await outsiderContext.close();
});
