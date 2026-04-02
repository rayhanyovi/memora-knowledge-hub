import { cpSync, existsSync, rmSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";

const repoRoot = process.cwd();
const nextDir = path.join(repoRoot, ".next");
const standaloneRoot = path.join(
  nextDir,
  "standalone",
  "memora-knowledge-hub",
);
const standaloneServerPath = path.join(standaloneRoot, "server.js");
const standaloneNextDir = path.join(standaloneRoot, ".next");
const standaloneStaticDir = path.join(standaloneNextDir, "static");
const standalonePublicDir = path.join(standaloneRoot, "public");

function runBuild() {
  rmSync(nextDir, {
    recursive: true,
    force: true,
    maxRetries: 10,
    retryDelay: 200,
  });

  const [buildCommand, buildArgs] =
    process.platform === "win32"
      ? ["cmd.exe", ["/d", "/s", "/c", "npm run build"]]
      : ["npm", ["run", "build"]];
  const buildResult = spawnSync(buildCommand, buildArgs, {
    cwd: repoRoot,
    env: process.env,
    stdio: "inherit",
  });

  if (buildResult.error) {
    throw buildResult.error;
  }

  if (buildResult.status !== 0) {
    console.error(
      `Playwright app build exited with code ${buildResult.status ?? "unknown"}.`,
    );
    process.exit(buildResult.status ?? 1);
  }
}

function copyRuntimeAssets() {
  const sourceStaticDir = path.join(nextDir, "static");
  const sourcePublicDir = path.join(repoRoot, "public");

  cpSync(sourceStaticDir, standaloneStaticDir, {
    recursive: true,
    force: true,
  });

  if (existsSync(sourcePublicDir)) {
    cpSync(sourcePublicDir, standalonePublicDir, {
      recursive: true,
      force: true,
    });
  }
}

runBuild();
copyRuntimeAssets();
await import(pathToFileURL(standaloneServerPath).href);
