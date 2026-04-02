import { expect, test, type Locator, type Page } from "@playwright/test";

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

function noteNav(page: Page) {
  return page.locator("aside nav").nth(1);
}

async function noteTitles(page: Page) {
  return noteNav(page).getByRole("link").allTextContents();
}

async function renameActiveNote(page: Page, title: string) {
  const titleInput = page.getByLabel("Document title");

  await titleInput.fill(title);
  await page.getByRole("button", { name: "Save title" }).click();

  await expect.poll(async () => {
    return (await noteTitles(page)).join(" | ");
  }).toContain(title);
}

async function createRootNote(page: Page, title: string) {
  await page.getByRole("button", { name: "Create note" }).click();
  await expect(page).toHaveURL(/\/app\/.+\/notes\/.+/);
  await expect(page.getByLabel("Document title")).toBeVisible();
  await renameActiveNote(page, title);
}

function noteRow(link: Locator) {
  return link.locator("xpath=ancestor::div[@draggable='true'][1]");
}

test("creates, nests, renames, reorders, moves, and archives notes in one workspace", async ({
  page,
}) => {
  const ownerEmail = "playwright-documents-owner@memora.app";

  await signInWithMockCallback(page, ownerEmail);
  await expect(page).toHaveURL(/\/app\/.+\/notes\/.+/);

  await createRootNote(page, "Alpha");
  await createRootNote(page, "Beta");

  await page.getByRole("button", { name: "Move Beta up" }).click();

  await expect.poll(async () => {
    const titles = await noteTitles(page);

    return {
      alphaIndex: titles.findIndex((title) => title.includes("Alpha")),
      betaIndex: titles.findIndex((title) => title.includes("Beta")),
    };
  }).toEqual({
    alphaIndex: 2,
    betaIndex: 1,
  });

  await page.getByRole("button", { name: "Create child note under Beta" }).click();
  await expect(page).toHaveURL(/\/app\/.+\/notes\/.+/);
  await renameActiveNote(page, "Beta child");

  await noteNav(page).getByRole("link", { name: "Alpha" }).click();
  await page.getByLabel("Parent note").selectOption({ label: "Beta" });
  await page.getByRole("button", { name: "Move note" }).click();

  await expect.poll(async () => {
    return await noteRow(
      noteNav(page).getByRole("link", { name: "Alpha" }),
    ).getAttribute("style");
  }).toContain("padding-left:22px");

  await noteNav(page).getByRole("link", { name: "Beta child" }).click();
  await page.getByRole("button", { name: "Archive note" }).click();

  await expect.poll(async () => {
    return (await noteTitles(page)).join(" | ");
  }).not.toContain("Beta child");
});

test("blocks note-route access for authenticated non-members", async ({
  page,
  browser,
}) => {
  const ownerEmail = "playwright-documents-guard-owner@memora.app";
  const outsiderEmail = "playwright-documents-guard-outsider@memora.app";

  await signInWithMockCallback(page, ownerEmail);
  await createRootNote(page, "Guarded note");
  const guardedNoteUrl = page.url();

  const outsiderContext = await browser.newContext();
  const outsiderPage = await outsiderContext.newPage();

  await signInWithMockCallback(outsiderPage, outsiderEmail);
  await outsiderPage.goto(guardedNoteUrl);

  await expect(
    outsiderPage.getByRole("heading", { name: "Workspace not found" }),
  ).toBeVisible();

  await outsiderContext.close();
});
