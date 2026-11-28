import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { FeedbackActions } from "@/components/FeedbackActions";
import { feedbackKindLabel, feedbackStatusLabel, semesterLabel } from "@/lib/categories";
import { getCurrentUser } from "@/lib/current-user";
import { getFeedbackForUser } from "@/lib/feedback";
import { formatDateTime } from "@/lib/format";
import { HttpError } from "@/lib/http";
import { audit } from "@/lib/audit";
import { canRespondToFeedback, isRole, ROLE_LABELS } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export default async function FeedbackDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { id } = await params;
  try {
    const feedback = await getFeedbackForUser(user, id);
    await audit({ actorId: user.id, action: "feedback_viewed", entity: "feedback", entityId: id });
    return (
      <>
        <p>
          <Link href="/dashboard/feedback">All feedback</Link>
        </p>
        <h1>{feedback.subject}</h1>
        <p>
          <code>{feedback.trackingNumber}</code> · {feedbackKindLabel(feedback.kind)}
        </p>
        <p>
          <span className={`badge ${feedback.status === "new" ? "open" : "done"}`}>{feedbackStatusLabel(feedback.status)}</span>
          {feedback.acknowledgedAt
            ? ` · acknowledged ${formatDateTime(feedback.acknowledgedAt)}${feedback.acknowledgedByName ? ` by ${feedback.acknowledgedByName}` : ""}`
            : ""}
        </p>
        <section className="grid-2 section">
          <article className="card">
            <h2>For</h2>
            <p>
              {feedback.facultyName}
              <br />
              {feedback.departmentName}
            </p>
            <p>Sent: {formatDateTime(feedback.createdAt)}</p>
          </article>
          <article className="card">
            <h2>From</h2>
            <p>{feedback.studentName}</p>
            <p>
              {feedback.programme} · {semesterLabel(feedback.semester)}
            </p>
            <p>{feedback.registrationNumber || "No registration number"}</p>
            <p>{feedback.studentEmail}</p>
            <p>{feedback.studentPhone}</p>
          </article>
        </section>
        <section className="card section">
          <h2>Feedback</h2>
          <p style={{ whiteSpace: "pre-wrap" }}>{feedback.message}</p>
        </section>
        <section className="section">
          <h2>Replies</h2>
          {feedback.replies.length === 0 ? <p className="muted">No reply yet.</p> : null}
          <ul>
            {feedback.replies.map((reply) => (
              <li key={reply.id}>
                <strong>
                  {reply.authorName} · {isRole(reply.authorRole) ? ROLE_LABELS[reply.authorRole] : reply.authorRole} · {formatDateTime(reply.createdAt)} PKT
                </strong>
                <p style={{ whiteSpace: "pre-wrap" }}>{reply.body}</p>
              </li>
            ))}
          </ul>
          <p className="hint">The sender can read these replies.</p>
        </section>
        {canRespondToFeedback(user) ? (
          <section className="section">
            <FeedbackActions id={feedback.id} acknowledged={feedback.status === "acknowledged"} />
          </section>
        ) : (
          <p className="banner info">You can read this feedback. Only the head of the department or office acknowledges it and replies.</p>
        )}
      </>
    );
  } catch (error) {
    if (error instanceof HttpError && error.status === 404) notFound();
    throw error;
  }
}
