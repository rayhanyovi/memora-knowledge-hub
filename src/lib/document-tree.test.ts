import {
  canArchiveDocumentSubtree,
  collectDocumentSubtreeIds,
  placeDocumentInSiblingOrder,
  reorderSiblingDocumentPositions,
  validateDocumentMove,
} from "@/src/lib/document-tree";

describe("reorderSiblingDocumentPositions", () => {
  const siblings = [
    {
      id: "a",
      parent_id: null,
      position: 0,
      created_at: "2026-04-01T00:00:00.000Z",
      updated_at: "2026-04-01T00:00:00.000Z",
    },
    {
      id: "b",
      parent_id: null,
      position: 1,
      created_at: "2026-04-02T00:00:00.000Z",
      updated_at: "2026-04-02T00:00:00.000Z",
    },
    {
      id: "c",
      parent_id: null,
      position: 2,
      created_at: "2026-04-03T00:00:00.000Z",
      updated_at: "2026-04-03T00:00:00.000Z",
    },
  ];

  it("swaps a note upward and normalizes positions", () => {
    expect(
      reorderSiblingDocumentPositions(siblings, "b", "up").map((sibling) => ({
        id: sibling.id,
        position: sibling.position,
      })),
    ).toEqual([
      { id: "b", position: 0 },
      { id: "a", position: 1 },
      { id: "c", position: 2 },
    ]);
  });

  it("keeps the first note stable when moving up", () => {
    expect(
      reorderSiblingDocumentPositions(siblings, "a", "up").map((sibling) => sibling.id),
    ).toEqual(["a", "b", "c"]);
  });
});

describe("placeDocumentInSiblingOrder", () => {
  const siblings = [
    {
      id: "a",
      parent_id: null,
      position: 0,
      created_at: "2026-04-01T00:00:00.000Z",
      updated_at: "2026-04-01T00:00:00.000Z",
    },
    {
      id: "b",
      parent_id: null,
      position: 1,
      created_at: "2026-04-02T00:00:00.000Z",
      updated_at: "2026-04-02T00:00:00.000Z",
    },
    {
      id: "c",
      parent_id: null,
      position: 2,
      created_at: "2026-04-03T00:00:00.000Z",
      updated_at: "2026-04-03T00:00:00.000Z",
    },
  ];

  it("places a note before the target index and normalizes positions", () => {
    expect(
      placeDocumentInSiblingOrder(siblings, "c", 0).map((sibling) => ({
        id: sibling.id,
        position: sibling.position,
      })),
    ).toEqual([
      { id: "c", position: 0 },
      { id: "a", position: 1 },
      { id: "b", position: 2 },
    ]);
  });

  it("can place a note at the end of the sibling list", () => {
    expect(
      placeDocumentInSiblingOrder(siblings, "a", 3).map((sibling) => sibling.id),
    ).toEqual(["b", "c", "a"]);
  });
});

describe("validateDocumentMove", () => {
  const documents = [
    { id: "root", parent_id: null },
    { id: "child", parent_id: "root" },
    { id: "grandchild", parent_id: "child" },
  ];

  it("blocks moving a note into itself", () => {
    expect(validateDocumentMove(documents, "child", "child")).toBe(
      "A note cannot become its own parent.",
    );
  });

  it("blocks moving a note into its own descendant", () => {
    expect(validateDocumentMove(documents, "root", "grandchild")).toBe(
      "A note cannot be moved into its own descendant.",
    );
  });

  it("allows valid moves", () => {
    expect(validateDocumentMove(documents, "grandchild", "root")).toBeNull();
  });
});

describe("collectDocumentSubtreeIds", () => {
  it("collects the full subtree for archive operations", () => {
    expect(
      [...collectDocumentSubtreeIds(
        [
          { id: "root", parent_id: null },
          { id: "child-a", parent_id: "root" },
          { id: "child-b", parent_id: "root" },
          { id: "grandchild", parent_id: "child-a" },
        ],
        "root",
      )],
    ).toEqual(["root", "child-a", "child-b", "grandchild"]);
  });
});

describe("canArchiveDocumentSubtree", () => {
  it("blocks archiving the last active note tree", () => {
    expect(canArchiveDocumentSubtree(3, 3)).toBe(false);
  });

  it("allows archive when another note remains active", () => {
    expect(canArchiveDocumentSubtree(4, 3)).toBe(true);
  });
});
