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
  await expect(page.locator("[data-ui-ready='true']")).toBeVisible();
  await page.getByRole("button", { name: "Create note" }).click({ force: true });
  await expect(page).toHaveURL(/\/app\/.+\/notes\/.+/);
  await expect(page.getByLabel("Document title")).toBeVisible();
  await expect(page.getByLabel("Document title")).toHaveValue("Untitled", {
    timeout: 10_000,
  });
  await renameActiveNote(page, title);
}

function uniqueEmail(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.round(Math.random() * 1_000_000)}@memora.app`;
}

test("creates, nests, renames, reorders, moves, and archives notes in one workspace", async ({
  page,
}) => {
  const ownerEmail = uniqueEmail("playwright-documents-owner");

  await signInWithMockCallback(page, ownerEmail);
  await expect(page).toHaveURL(/\/app\/.+\/notes\/.+/);
  await expect(page.locator("[data-ui-ready='true']")).toBeVisible();
  await expect(page.getByLabel("Document title")).toHaveValue(/First Note/);

  await createRootNote(page, "Alpha");
  await createRootNote(page, "Beta");

  await noteNav(page)
    .getByRole("button", { name: "Move Beta up" })
    .first()
    .click();

  await expect.poll(async () => {
    const titles = await noteTitles(page);

    return {
      alphaIndex: titles.findIndex((title) => title.includes("Alpha")),
      betaIndex: titles.findIndex((title) => title.includes("Beta")),
    };
  }).toMatchObject({
    alphaIndex: expect.any(Number),
    betaIndex: expect.any(Number),
  });
  await expect.poll(async () => {
    const titles = await noteTitles(page);
    const alphaIndex = titles.findIndex((title) => title.includes("Alpha"));
    const betaIndex = titles.findIndex((title) => title.includes("Beta"));
    return betaIndex >= 0 && alphaIndex >= 0 && betaIndex < alphaIndex;
  }).toBe(true);

  await noteNav(page)
    .getByRole("button", { name: "Create child note under Beta" })
    .first()
    .click();
  await expect(page).toHaveURL(/\/app\/.+\/notes\/.+/);
  await expect(page.getByLabel("Document title")).toHaveValue("Untitled");
  await renameActiveNote(page, "Beta child");

  await noteNav(page).getByRole("link", { name: "Alpha" }).click();
  await page.getByLabel("Parent note").selectOption({ label: "Beta" });
  await page.getByRole("button", { name: "Move note" }).click();

  await noteNav(page)
    .getByRole("button", { name: "Create child note under Alpha" })
    .click();
  await expect(page.getByLabel("Document title")).toHaveValue("Untitled");
  await renameActiveNote(page, "Alpha child");

  await noteNav(page).getByRole("link", { name: "Beta child" }).click();
  await page.getByRole("button", { name: "Archive note" }).click();

  await expect.poll(async () => {
    return (await noteTitles(page)).join(" | ");
  }).not.toContain("Beta child");

  await expect.poll(async () => {
    return (await noteTitles(page)).join(" | ");
  }).toContain("Alpha child");
});

test("blocks note-route access for authenticated non-members", async ({
  page,
  browser,
}) => {
  const ownerEmail = uniqueEmail("playwright-documents-guard-owner");
  const outsiderEmail = uniqueEmail("playwright-documents-guard-outsider");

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
