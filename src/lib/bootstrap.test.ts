import type { User } from "@supabase/supabase-js";

type TableName =
  | "profiles"
  | "workspaces"
  | "workspace_members"
  | "documents"
  | "document_bodies";

type DatabaseState = Record<TableName, Record<string, unknown>[]>;

let activeState: DatabaseState;
let ensureUserBootstrap: typeof import("@/src/lib/bootstrap").ensureUserBootstrap;

function createState(): DatabaseState {
  return {
    profiles: [],
    workspaces: [],
    workspace_members: [],
    documents: [],
    document_bodies: [],
  };
}

function createIdFactory(prefix: string) {
  let current = 0;

  return () => {
    current += 1;
    return `${prefix}-${current}`;
  };
}

const nextWorkspaceId = createIdFactory("workspace");
const nextWorkspaceMemberId = createIdFactory("membership");
const nextDocumentId = createIdFactory("document");

function cloneRow(row: Record<string, unknown>) {
  return structuredClone(row);
}

function pickColumns(
  row: Record<string, unknown>,
  columns: string | undefined,
): Record<string, unknown> {
  if (!columns || columns === "*") {
    return cloneRow(row);
  }

  return columns
    .split(",")
    .map((column) => column.trim())
    .reduce<Record<string, unknown>>((result, column) => {
      result[column] = row[column];
      return result;
    }, {});
}

class SelectBuilder {
  private readonly filters: ((row: Record<string, unknown>) => boolean)[] = [];
  private orderBy:
    | {
        column: string;
        ascending: boolean;
      }
    | undefined;
  private rowLimit: number | undefined;

  constructor(
    private readonly table: TableName,
    private readonly columns: string | undefined,
  ) {}

  eq(column: string, value: unknown) {
    this.filters.push((row) => row[column] === value);
    return this;
  }

  is(column: string, value: unknown) {
    this.filters.push((row) => row[column] === value);
    return this;
  }

  order(column: string, options: { ascending: boolean }) {
    this.orderBy = {
      column,
      ascending: options.ascending,
    };
    return this;
  }

  limit(value: number) {
    this.rowLimit = value;
    return this;
  }

  async maybeSingle() {
    const rows = this.resolveRows();
    return {
      data: rows[0] ? pickColumns(rows[0], this.columns) : null,
      error: null,
    };
  }

  async single() {
    const rows = this.resolveRows();

    return {
      data: pickColumns(rows[0], this.columns),
      error: null,
    };
  }

  private resolveRows() {
    let rows = activeState[this.table].filter((row) =>
      this.filters.every((filter) => filter(row)),
    );

    if (this.orderBy) {
      const { column, ascending } = this.orderBy;
      rows = [...rows].sort((left, right) => {
        const leftValue = left[column];
        const rightValue = right[column];

        if (leftValue === rightValue) {
          return 0;
        }

        if (leftValue == null) {
          return ascending ? -1 : 1;
        }

        if (rightValue == null) {
          return ascending ? 1 : -1;
        }

        if (typeof leftValue === "string" && typeof rightValue === "string") {
          return ascending
            ? leftValue.localeCompare(rightValue)
            : rightValue.localeCompare(leftValue);
        }

        return ascending
          ? Number(leftValue) - Number(rightValue)
          : Number(rightValue) - Number(leftValue);
      });
    }

    if (this.rowLimit !== undefined) {
      rows = rows.slice(0, this.rowLimit);
    }

    return rows;
  }
}

class InsertBuilder {
  constructor(
    private readonly table: TableName,
    private readonly row: Record<string, unknown>,
  ) {}

  then<TResult1 = { error: null }, TResult2 = never>(
    onfulfilled?:
      | ((value: { error: null }) => TResult1 | PromiseLike<TResult1>)
      | null,
    onrejected?:
      | ((reason: unknown) => TResult2 | PromiseLike<TResult2>)
      | null,
  ) {
    return Promise.resolve({ error: null }).then(onfulfilled, onrejected);
  }

  select(columns: string) {
    return {
      single: async () => ({
        data: pickColumns(this.row, columns),
        error: null,
      }),
    };
  }
}

class FakeAdminClient {
  from(table: TableName) {
    return {
      upsert: async (payload: Record<string, unknown>) => {
        const existingIndex = activeState[table].findIndex(
          (row) => row.id === payload.id,
        );

        if (existingIndex >= 0) {
          activeState[table][existingIndex] = {
            ...activeState[table][existingIndex],
            ...cloneRow(payload),
          };
        } else {
          activeState[table].push(cloneRow(payload));
        }

        return { error: null };
      },
      select: (columns?: string) => new SelectBuilder(table, columns),
      insert: (payload: Record<string, unknown>) => {
        const now = new Date().toISOString();
        const row = createInsertRow(table, payload, now);
        activeState[table].push(row);
        return new InsertBuilder(table, row);
      },
    };
  }
}

function createInsertRow(
  table: TableName,
  payload: Record<string, unknown>,
  now: string,
) {
  switch (table) {
    case "workspaces":
      return {
        id: nextWorkspaceId(),
        slug: null,
        created_at: now,
        updated_at: now,
        ...cloneRow(payload),
      };
    case "workspace_members":
      return {
        id: nextWorkspaceMemberId(),
        joined_at: now,
        ...cloneRow(payload),
      };
    case "documents":
      return {
        id: nextDocumentId(),
        icon: null,
        cover_image_path: null,
        archived_at: null,
        created_at: now,
        updated_at: now,
        ...cloneRow(payload),
      };
    case "document_bodies":
      return {
        yjs_state: "",
        updated_at: now,
        ...cloneRow(payload),
      };
    default:
      return {
        created_at: now,
        updated_at: now,
        ...cloneRow(payload),
      };
  }
}

function createUser(): User {
  return {
    id: "user-1",
    email: "rayhan@memora.app",
    app_metadata: {},
    user_metadata: {
      display_name: "Rayhan",
    },
    aud: "authenticated",
    created_at: "2026-04-02T00:00:00.000Z",
  } as User;
}

describe("ensureUserBootstrap", () => {
  beforeAll(async () => {
    const adminModule = await import("@/src/lib/supabase/admin");
    vi.spyOn(adminModule, "createAdminSupabaseClient").mockImplementation(
      () => new FakeAdminClient() as never,
    );
    const bootstrapModule = await import("@/src/lib/bootstrap");
    ensureUserBootstrap = bootstrapModule.ensureUserBootstrap;
  });

  beforeEach(() => {
    activeState = createState();
  });

  it("creates the personal workspace bundle once and reuses it on repeat calls", async () => {
    const user = createUser();

    const firstResult = await ensureUserBootstrap(user);
    const secondResult = await ensureUserBootstrap(user);

    expect(firstResult).toEqual(secondResult);
    expect(activeState.profiles).toHaveLength(1);
    expect(activeState.workspaces).toHaveLength(1);
    expect(activeState.workspace_members).toHaveLength(1);
    expect(activeState.documents).toHaveLength(1);
    expect(activeState.document_bodies).toHaveLength(1);

    expect(activeState.documents[0]).toMatchObject({
      workspace_id: firstResult.workspaceId,
      position: 0,
      title: "Rayhan's First Note",
      created_by: user.id,
      updated_by: user.id,
    });
    expect(activeState.document_bodies[0]).toMatchObject({
      document_id: firstResult.documentId,
      workspace_id: firstResult.workspaceId,
      updated_by: user.id,
    });
  });
});
