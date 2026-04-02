import {
  MAX_IMAGE_UPLOAD_BYTES,
  buildWorkspaceAssetReadUrl,
  buildWorkspaceAssetPath,
  isWorkspaceAssetPathForDocument,
  validateImageUpload,
} from "@/src/lib/assets";

describe("asset helpers", () => {
  it("builds workspace-scoped asset paths with a stable prefix", () => {
    expect(
      buildWorkspaceAssetPath(
        "workspace-1",
        "document-1",
        "Hero Banner.PNG",
      ),
    ).toMatch(
      /^workspace-1\/document-1\/[0-9a-f-]+-hero-banner\.png$/,
    );
  });

  it("rejects unsupported image mime types", () => {
    expect(() =>
      validateImageUpload({
        type: "image/svg+xml",
        size: 1_024,
      }),
    ).toThrow(
      "Only AVIF, GIF, JPEG, PNG, and WebP images are supported in Memora v1.",
    );
  });

  it("rejects files above the size limit", () => {
    expect(() =>
      validateImageUpload({
        type: "image/png",
        size: MAX_IMAGE_UPLOAD_BYTES + 1,
      }),
    ).toThrow("Images must be 10 MB or smaller.");
  });

  it("builds stable read URLs for uploaded workspace assets", () => {
    expect(
      buildWorkspaceAssetReadUrl(
        "workspace-1",
        "document-1",
        "workspace-1/document-1/asset.png",
      ),
    ).toBe(
      "/api/workspaces/workspace-1/documents/document-1/assets?path=workspace-1%2Fdocument-1%2Fasset.png",
    );
  });

  it("validates workspace-scoped asset paths against the owning document", () => {
    expect(
      isWorkspaceAssetPathForDocument(
        "workspace-1",
        "document-1",
        "workspace-1/document-1/asset.png",
      ),
    ).toBe(true);

    expect(
      isWorkspaceAssetPathForDocument(
        "workspace-1",
        "document-1",
        "workspace-1/document-2/asset.png",
      ),
    ).toBe(false);
  });
});
