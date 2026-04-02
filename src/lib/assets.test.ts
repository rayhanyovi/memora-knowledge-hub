import {
  MAX_IMAGE_UPLOAD_BYTES,
  buildWorkspaceAssetPath,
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
});
