import { redirect } from "next/navigation";

import { FallbackState } from "@/src/components/system/fallback-state";
import { requireUser } from "@/src/lib/auth";
import { ensureUserBootstrap } from "@/src/lib/bootstrap";
import { formatMissingEnvMessage, getServerEnv } from "@/src/lib/env";

export default async function AppEntryPage() {
  const env = getServerEnv();

  if (!env.isAdminConfigured) {
    return (
      <FallbackState
        eyebrow="Configuration"
        title="Memora bootstrap is not configured"
        description={formatMissingEnvMessage(
          "The bootstrap data layer",
          env.missingKeys,
        )}
        details={env.missingKeys}
        primaryAction={{
          href: "/",
          label: "Back to home",
        }}
      />
    );
  }

  const user = await requireUser();
  let bootstrapResult: Awaited<ReturnType<typeof ensureUserBootstrap>>;

  try {
    bootstrapResult = await ensureUserBootstrap(user);
  } catch (error) {
    return (
      <FallbackState
        eyebrow="Workspace"
        title="Personal workspace bootstrap failed"
        description="Memora could not finish creating or loading your starter workspace right now."
        details={
          error instanceof Error
            ? [error.message]
            : ["Unknown bootstrap failure."]
        }
        primaryAction={{
          href: "/login",
          label: "Back to login",
        }}
      />
    );
  }

  redirect(`/app/${bootstrapResult.workspaceId}/notes/${bootstrapResult.documentId}`);
}
