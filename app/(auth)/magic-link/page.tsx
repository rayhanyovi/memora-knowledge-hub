import { redirect } from "next/navigation";

import { requestMagicLink } from "@/src/actions/auth";
import { MagicLinkForm } from "@/src/components/auth/magic-link-form";
import { getCurrentUser } from "@/src/lib/auth";

export default async function MagicLinkPage() {
  const user = await getCurrentUser();

  if (user) {
    redirect("/app");
  }

  return <MagicLinkForm action={requestMagicLink} />;
}
