import { redirect } from "next/navigation";

import { requestMagicLink } from "@/src/actions/auth";
import { MagicLinkForm } from "@/src/components/auth/magic-link-form";
import { getCurrentUser } from "@/src/lib/auth";
import { normalizeNextPath } from "@/src/lib/auth-routing";

interface MagicLinkPageProps {
  searchParams: Promise<{
    next?: string;
  }>;
}

export default async function MagicLinkPage({
  searchParams,
}: MagicLinkPageProps) {
  const user = await getCurrentUser();
  const { next } = await searchParams;

  if (user) {
    redirect(normalizeNextPath(next));
  }

  return <MagicLinkForm action={requestMagicLink} next={next} />;
}
