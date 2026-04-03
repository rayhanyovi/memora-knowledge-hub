import { spawnSync } from "node:child_process";

const repoRoot = process.cwd();

function runBuild() {
  const [buildCommand, buildArgs] =
    process.platform === "win32"
      ? ["cmd.exe", ["/d", "/s", "/c", "npm run build"]]
      : ["npm", ["run", "build"]];
  const buildResult = spawnSync(buildCommand, buildArgs, {
    cwd: repoRoot,
    env: {
      ...process.env,
      NEXT_DISABLE_TURBOPACK: process.env.NEXT_DISABLE_TURBOPACK ?? "1",
    },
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

function runStart() {
  const [startCommand, startArgs] =
    process.platform === "win32"
      ? ["cmd.exe", ["/d", "/s", "/c", "npm run start"]]
      : ["npm", ["run", "start"]];

  const startResult = spawnSync(startCommand, startArgs, {
    cwd: repoRoot,
    env: {
      ...process.env,
      HOSTNAME: process.env.HOSTNAME ?? "localhost",
      PORT: process.env.PORT ?? "3100",
    },
    stdio: "inherit",
  });

  if (startResult.error) {
    throw startResult.error;
  }

  process.exit(startResult.status ?? 0);
}

runBuild();
runStart();
