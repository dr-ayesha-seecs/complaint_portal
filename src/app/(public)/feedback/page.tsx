import { Suspense } from "react";
import type { Metadata } from "next";
import { FeedbackForm } from "@/components/FeedbackForm";
import { SubmitFormSkeleton } from "@/components/SubmitFormSkeleton";
import { getCachedPublicOrganisation } from "@/lib/public-org";

export const metadata: Metadata = { title: "Give feedback" };
// Prerender the form, like /submit. Refresh at most once a minute, or when Contacts change.
export const dynamic = "force-static";
export const revalidate = 60;

export default async function FeedbackPage() {
  const org = await getCachedPublicOrganisation();
  return (
    <div className="wrap">
      <Suspense fallback={<SubmitFormSkeleton />}>
        <FeedbackForm org={org} turnstileSiteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || ""} />
      </Suspense>
    </div>
  );
}
