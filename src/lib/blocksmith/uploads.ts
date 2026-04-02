import type { FileUploadAdapter } from "@blocksmith/editor";

export function createMemoraFileUploadAdapter(
  workspaceId: string,
  documentId: string,
): FileUploadAdapter {
  return {
    async uploadImage(file) {
      const formData = new FormData();
      formData.set("file", file);

      const response = await fetch(
        `/api/workspaces/${workspaceId}/documents/${documentId}/assets`,
        {
          method: "POST",
          body: formData,
        },
      );

      const payload = (await response.json()) as {
        error?: string;
        src?: string;
      };

      if (!response.ok || !payload.src) {
        throw new Error(payload.error ?? "Image upload failed.");
      }

      return {
        src: payload.src,
        alt: file.name,
      };
    },
  };
}
