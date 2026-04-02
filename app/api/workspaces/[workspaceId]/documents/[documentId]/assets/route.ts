import { NextResponse } from "next/server";

import {
  WORKSPACE_ASSETS_BUCKET,
  buildWorkspaceAssetPath,
  validateImageUpload,
} from "@/src/lib/assets";
import { requireDocumentEditor } from "@/src/lib/authz";
import { createServerSupabaseClient } from "@/src/lib/supabase/server";

interface AssetUploadRouteProps {
  params: Promise<{
    workspaceId: string;
    documentId: string;
  }>;
}

export async function POST(
  request: Request,
  { params }: AssetUploadRouteProps,
) {
  const { workspaceId, documentId } = await params;
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: "Authentication is required." },
      { status: 401 },
    );
  }

  try {
    const document = await requireDocumentEditor(documentId, user.id);

    if (document.workspace_id !== workspaceId) {
      return NextResponse.json(
        { error: "Document does not belong to this workspace." },
        { status: 404 },
      );
    }
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "You do not have access to this document.",
      },
      { status: 403 },
    );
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
  const { error: uploadError } = await supabase.storage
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
  });
}
