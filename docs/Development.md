# Development Notes

## Local Blocksmith Workflow

Memora consumes Blocksmith through the local package dependency declared in `package.json`:

- `@blocksmith/editor`: `file:../blocksmith/packages/editor`

Rules:

- import only from Blocksmith public exports:
  - `@blocksmith/editor`
  - `@blocksmith/editor/addons`
  - `@blocksmith/editor/styles.css`
- do not import from `../blocksmith/.../src`
- keep Memora-side integration code inside `src/lib/blocksmith`

### One-Time Setup

1. Install Blocksmith workspace dependencies:

   ```bash
   cd ../blocksmith
   npm install
   ```

2. Install Memora dependencies:

   ```bash
   cd ../memora-knowledge-hub
   npm install
   ```

### Normal Linked-Package Development

When editing the editor package itself, run the Blocksmith editor watcher in the sibling repo:

```bash
cd ../blocksmith
npm run dev:editor
```

This watches the editor package and keeps `packages/editor/dist` updated for:

- `dist/index.js`
- `dist/addons.js`
- `dist/styles.css`

Then run Memora normally in a separate terminal:

```bash
cd ../memora-knowledge-hub
npm run dev
```

### One-Off Rebuild

If you only need to rebuild the editor once:

```bash
cd ../blocksmith
npm run build:editor
```

### When Memora Needs `npm install` Again

Re-run `npm install` in `memora-knowledge-hub` when one of these changes:

- the Blocksmith package name
- the Blocksmith `exports` map
- the Blocksmith dependency graph in a way that affects the linked package install
- the Memora dependency declaration for `@blocksmith/editor`

If only the built `dist` output changes, rebuilding Blocksmith is enough.

### Why Next.js Can Resolve The Linked Package

Memora sets `turbopack.root` to the parent directory in `next.config.ts` so Next.js 16 can resolve the linked sibling package during development and production builds.
