import { NextResponse } from "next/server";

import {
  WORKSPACE_ASSETS_BUCKET,
  buildWorkspaceAssetReadUrl,
  buildWorkspaceAssetPath,
  isWorkspaceAssetPathForDocument,
  validateImageUpload,
} from "@/src/lib/assets";
import { getCurrentUser } from "@/src/lib/auth";
import { requireDocumentRole } from "@/src/lib/authz";
import {
  formatMissingEnvMessage,
  getPublicEnv,
  PUBLIC_SUPABASE_ENV_KEYS,
} from "@/src/lib/env";
import {
  deleteMockWorkspaceAsset,
  getMockWorkspaceAsset,
  storeMockWorkspaceAsset,
} from "@/src/lib/e2e/mock-assets";
import { logMemoraEvent } from "@/src/lib/logger";
import { createServerSupabaseClient } from "@/src/lib/supabase/server";

interface AssetUploadRouteProps {
  params: Promise<{
    workspaceId: string;
    documentId: string;
  }>;
}

async function requireAssetDocumentAccess(
  workspaceId: string,
  documentId: string,
  allowedRoles: Parameters<typeof requireDocumentRole>[2],
) {
  const env = getPublicEnv();
  const user = await getCurrentUser();

  if (!user) {
    logMemoraEvent("assets", "warn", "assets.access.denied", {
      workspaceId,
      documentId,
      reason: "Unauthenticated request.",
      allowedRoles,
    });
    return {
      error: NextResponse.json(
        { error: "Authentication is required." },
        { status: 401 },
      ),
    };
  }

  if (!env.isSupabaseConfigured && !env.isE2EAuthMockEnabled) {
    return {
      error: NextResponse.json(
        {
          error: formatMissingEnvMessage(
            "Workspace asset access",
            env.missingKeys.filter((key) =>
              PUBLIC_SUPABASE_ENV_KEYS.includes(
                key as (typeof PUBLIC_SUPABASE_ENV_KEYS)[number],
              ),
            ),
          ),
        },
        { status: 503 },
      ),
    };
  }

  try {
    const document = await requireDocumentRole(documentId, user.id, allowedRoles);

    if (document.workspace_id !== workspaceId) {
      logMemoraEvent("assets", "warn", "assets.access.denied", {
        workspaceId,
        documentId,
        userId: user.id,
        reason: "Document does not belong to the requested workspace.",
      });
      return {
        error: NextResponse.json(
          { error: "Document does not belong to this workspace." },
          { status: 404 },
        ),
      };
    }
  } catch (error) {
    logMemoraEvent("assets", "warn", "assets.access.denied", {
      workspaceId,
      documentId,
      userId: user.id,
      reason:
        error instanceof Error
          ? error.message
          : "You do not have access to this document.",
    });
    return {
      error: NextResponse.json(
        {
          error:
            error instanceof Error
              ? error.message
              : "You do not have access to this document.",
        },
        { status: 403 },
      ),
    };
  }

  return {
    error: null,
    supabase: env.isE2EAuthMockEnabled
      ? null
      : await createServerSupabaseClient(),
  };
}

export async function POST(
  request: Request,
  { params }: AssetUploadRouteProps,
) {
  const { workspaceId, documentId } = await params;
  const access = await requireAssetDocumentAccess(workspaceId, documentId, [
    "owner",
    "admin",
    "editor",
  ]);

  if (access.error) {
    return access.error;
  }

  const formData = await request.formData();
  const file = formData.get("file");

  if (!(file instanceof File)) {
    logMemoraEvent("assets", "warn", "assets.upload.rejected", {
      workspaceId,
      documentId,
      reason: "Missing file field.",
    });
    return NextResponse.json(
      { error: "Upload payload must include a file field." },
      { status: 400 },
    );
  }

  try {
    validateImageUpload(file);
  } catch (error) {
    logMemoraEvent("assets", "warn", "assets.upload.rejected", {
      workspaceId,
      documentId,
      filename: file.name,
      reason:
        error instanceof Error
          ? error.message
          : "Upload validation failed.",
    });
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Upload validation failed.",
      },
      { status: 400 },
    );
  }

  const assetPath = buildWorkspaceAssetPath(workspaceId, documentId, file.name);

  if (!access.supabase) {
    await storeMockWorkspaceAsset(assetPath, file);

    logMemoraEvent("assets", "info", "assets.upload.succeeded", {
      workspaceId,
      documentId,
      filename: file.name,
      path: assetPath,
      storage: "mock",
    });

    return NextResponse.json({
      bucket: WORKSPACE_ASSETS_BUCKET,
      path: assetPath,
      src: buildWorkspaceAssetReadUrl(workspaceId, documentId, assetPath),
    });
  }

  const { error: uploadError } = await access.supabase.storage
    .from(WORKSPACE_ASSETS_BUCKET)
    .upload(assetPath, file, {
      cacheControl: "3600",
      contentType: file.type,
      upsert: false,
    });

  if (uploadError) {
    logMemoraEvent("assets", "error", "assets.upload.failed", {
      workspaceId,
      documentId,
      filename: file.name,
      path: assetPath,
      message: uploadError.message,
    });
    return NextResponse.json(
      { error: uploadError.message },
      { status: 500 },
    );
  }

  logMemoraEvent("assets", "info", "assets.upload.succeeded", {
    workspaceId,
    documentId,
    filename: file.name,
    path: assetPath,
  });
  return NextResponse.json({
    bucket: WORKSPACE_ASSETS_BUCKET,
    path: assetPath,
    src: buildWorkspaceAssetReadUrl(workspaceId, documentId, assetPath),
  });
}

export async function GET(
  request: Request,
  { params }: AssetUploadRouteProps,
) {
  const { workspaceId, documentId } = await params;
  const requestUrl = new URL(request.url);
  const assetPath = requestUrl.searchParams.get("path");
  const access = await requireAssetDocumentAccess(workspaceId, documentId, [
    "owner",
    "admin",
    "editor",
    "viewer",
  ]);

  if (access.error) {
    return access.error;
  }

  if (!assetPath || !isWorkspaceAssetPathForDocument(workspaceId, documentId, assetPath)) {
    logMemoraEvent("assets", "warn", "assets.read.rejected", {
      workspaceId,
      documentId,
      path: assetPath,
      reason: "Asset path is invalid for this document.",
    });
    return NextResponse.json(
      { error: "Asset path is invalid for this document." },
      { status: 400 },
    );
  }

  if (!access.supabase) {
    const asset = getMockWorkspaceAsset(assetPath);

    if (!asset) {
      logMemoraEvent("assets", "warn", "assets.read.failed", {
        workspaceId,
        documentId,
        path: assetPath,
        message: "Mock asset not found.",
      });
      return NextResponse.json(
        { error: "Asset not found." },
        { status: 404 },
      );
    }

    logMemoraEvent("assets", "info", "assets.read.succeeded", {
      workspaceId,
      documentId,
      path: assetPath,
      storage: "mock",
    });

    const assetBytes = asset.data.buffer.slice(
      asset.data.byteOffset,
      asset.data.byteOffset + asset.data.byteLength,
    ) as ArrayBuffer;

    return new Response(assetBytes, {
      headers: {
        "Cache-Control": "private, max-age=3600",
        "Content-Type": asset.contentType,
        "Content-Disposition": `inline; filename="${asset.filename}"`,
      },
    });
  }

  const { data, error } = await access.supabase.storage
    .from(WORKSPACE_ASSETS_BUCKET)
    .download(assetPath);

  if (error) {
    logMemoraEvent("assets", "warn", "assets.read.failed", {
      workspaceId,
      documentId,
      path: assetPath,
      message: error.message,
    });
    return NextResponse.json(
      { error: error.message },
      { status: 404 },
    );
  }

  logMemoraEvent("assets", "info", "assets.read.succeeded", {
    workspaceId,
    documentId,
    path: assetPath,
  });
  return new Response(data, {
    headers: {
      "Cache-Control": "private, max-age=3600",
      "Content-Type": data.type || "application/octet-stream",
    },
  });
}

export async function DELETE(
  request: Request,
  { params }: AssetUploadRouteProps,
) {
  const { workspaceId, documentId } = await params;
  const requestUrl = new URL(request.url);
  const assetPath = requestUrl.searchParams.get("path");
  const access = await requireAssetDocumentAccess(workspaceId, documentId, [
    "owner",
    "admin",
    "editor",
  ]);

  if (access.error) {
    return access.error;
  }

  if (!assetPath || !isWorkspaceAssetPathForDocument(workspaceId, documentId, assetPath)) {
    logMemoraEvent("assets", "warn", "assets.delete.rejected", {
      workspaceId,
      documentId,
      path: assetPath,
      reason: "Asset path is invalid for this document.",
    });
    return NextResponse.json(
      { error: "Asset path is invalid for this document." },
      { status: 400 },
    );
  }

  if (!access.supabase) {
    const deleted = deleteMockWorkspaceAsset(assetPath);

    if (!deleted) {
      logMemoraEvent("assets", "error", "assets.delete.failed", {
        workspaceId,
        documentId,
        path: assetPath,
        message: "Asset not found.",
      });
      return NextResponse.json(
        { error: "Asset not found." },
        { status: 404 },
      );
    }

    logMemoraEvent("assets", "info", "assets.delete.succeeded", {
      workspaceId,
      documentId,
      path: assetPath,
      storage: "mock",
    });
    return new Response(null, {
      status: 204,
    });
  }

  const { error } = await access.supabase.storage
    .from(WORKSPACE_ASSETS_BUCKET)
    .remove([assetPath]);

  if (error) {
    logMemoraEvent("assets", "error", "assets.delete.failed", {
      workspaceId,
      documentId,
      path: assetPath,
      message: error.message,
    });
    return NextResponse.json(
      { error: error.message },
      { status: 500 },
    );
  }

  logMemoraEvent("assets", "info", "assets.delete.succeeded", {
    workspaceId,
    documentId,
    path: assetPath,
  });
  return new Response(null, {
    status: 204,
  });
}
