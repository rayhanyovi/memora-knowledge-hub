import { randomUUID } from "node:crypto";

export const WORKSPACE_ASSETS_BUCKET = "workspace-assets";
export const MAX_IMAGE_UPLOAD_BYTES = 10 * 1024 * 1024;

const allowedImageMimeTypes = new Set([
  "image/avif",
  "image/gif",
  "image/jpeg",
  "image/png",
  "image/webp",
]);

function sanitizeFileName(fileName: string) {
  const normalized = fileName.trim().toLowerCase();
  const sanitized = normalized
    .replace(/[^a-z0-9.-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

  return sanitized || "asset";
}

export function buildWorkspaceAssetPath(
  workspaceId: string,
  documentId: string,
  fileName: string,
) {
  return `${workspaceId}/${documentId}/${randomUUID()}-${sanitizeFileName(fileName)}`;
}

export function buildWorkspaceAssetReadUrl(
  workspaceId: string,
  documentId: string,
  assetPath: string,
) {
  const query = new URLSearchParams({
    path: assetPath,
  });

  return `/api/workspaces/${workspaceId}/documents/${documentId}/assets?${query.toString()}`;
}

export function isWorkspaceAssetPathForDocument(
  workspaceId: string,
  documentId: string,
  assetPath: string,
) {
  return assetPath.startsWith(`${workspaceId}/${documentId}/`);
}

export function validateImageUpload(file: { type: string; size: number }) {
  if (!allowedImageMimeTypes.has(file.type)) {
    throw new Error(
      "Only AVIF, GIF, JPEG, PNG, and WebP images are supported in Memora v1.",
    );
  }

  if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
    throw new Error("Images must be 10 MB or smaller.");
  }
}
