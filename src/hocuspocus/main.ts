import { createMemoraHocuspocusServer } from "@/src/hocuspocus/server";

async function main() {
  const server = createMemoraHocuspocusServer();
  await server.listen();
}

void main().catch((error: unknown) => {
  console.error("Failed to start Memora Hocuspocus:", error);
  process.exitCode = 1;
});
