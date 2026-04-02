import "server-only";

import { Buffer } from "node:buffer";

type MockWorkspaceAsset = {
  contentType: string;
  data: Buffer;
  filename: string;
};

function getMockWorkspaceAssetStore() {
  const globalScope = globalThis as typeof globalThis & {
    __memoraE2EAssetStore?: Map<string, MockWorkspaceAsset>;
  };

  if (!globalScope.__memoraE2EAssetStore) {
    globalScope.__memoraE2EAssetStore = new Map();
  }

  return globalScope.__memoraE2EAssetStore;
}

export async function storeMockWorkspaceAsset(path: string, file: File) {
  const contentType = file.type || "application/octet-stream";
  const data = Buffer.from(await file.arrayBuffer());

  getMockWorkspaceAssetStore().set(path, {
    contentType,
    data,
    filename: file.name,
  });
}

export function getMockWorkspaceAsset(path: string) {
  return getMockWorkspaceAssetStore().get(path) ?? null;
}

export function deleteMockWorkspaceAsset(path: string) {
  return getMockWorkspaceAssetStore().delete(path);
}
