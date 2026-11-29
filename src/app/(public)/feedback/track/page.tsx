import type { Metadata } from "next";
import { FeedbackTrackPanel } from "@/components/FeedbackTrackPanel";

export const revalidate = 60;

export const metadata: Metadata = { title: "Check your feedback" };

export default function FeedbackTrackPage() {
  return (
    <div className="wrap">
      <FeedbackTrackPanel />
    </div>
  );
}
