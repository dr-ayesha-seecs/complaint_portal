import { redirect } from "next/navigation";
import { SubmitForm } from "@/components/SubmitForm";
import { getCurrentUser } from "@/lib/current-user";
import { getCachedPublicOrganisation } from "@/lib/public-org";
import { canFileOnBehalf } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export default async function FileOnBehalfPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!canFileOnBehalf(user)) redirect("/dashboard");
  const org = await getCachedPublicOrganisation();
  return <SubmitForm org={org} turnstileSiteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || ""} onBehalf />;
}
