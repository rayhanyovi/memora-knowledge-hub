import { NextResponse } from "next/server";

import {
  WORKSPACE_ASSETS_BUCKET,
  buildWorkspaceAssetReadUrl,
  buildWorkspaceAssetPath,
  isWorkspaceAssetPathForDocument,
  validateImageUpload,
} from "@/src/lib/assets";
import { requireDocumentRole } from "@/src/lib/authz";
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
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      error: NextResponse.json(
        { error: "Authentication is required." },
        { status: 401 },
      ),
    };
  }

  try {
    const document = await requireDocumentRole(documentId, user.id, allowedRoles);

    if (document.workspace_id !== workspaceId) {
      return {
        error: NextResponse.json(
          { error: "Document does not belong to this workspace." },
          { status: 404 },
        ),
      };
    }
  } catch (error) {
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
    supabase,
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
    return NextResponse.json(
      { error: "Upload payload must include a file field." },
      { status: 400 },
    );
  }

  try {
    validateImageUpload(file);
  } catch (error) {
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
  const { error: uploadError } = await access.supabase.storage
    .from(WORKSPACE_ASSETS_BUCKET)
    .upload(assetPath, file, {
      cacheControl: "3600",
      contentType: file.type,
      upsert: false,
    });

  if (uploadError) {
    return NextResponse.json(
      { error: uploadError.message },
      { status: 500 },
    );
  }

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
    return NextResponse.json(
      { error: "Asset path is invalid for this document." },
      { status: 400 },
    );
  }

  const { data, error } = await access.supabase.storage
    .from(WORKSPACE_ASSETS_BUCKET)
    .download(assetPath);

  if (error) {
    return NextResponse.json(
      { error: error.message },
      { status: 404 },
    );
  }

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
    return NextResponse.json(
      { error: "Asset path is invalid for this document." },
      { status: 400 },
    );
  }

  const { error } = await access.supabase.storage
    .from(WORKSPACE_ASSETS_BUCKET)
    .remove([assetPath]);

  if (error) {
    return NextResponse.json(
      { error: error.message },
      { status: 500 },
    );
  }

  return new Response(null, {
    status: 204,
  });
}
