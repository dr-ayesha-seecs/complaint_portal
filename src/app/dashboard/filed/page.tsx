import Link from "next/link";
import { redirect } from "next/navigation";
import { StatusBadge } from "@/components/StatusBadge";
import { getCurrentUser } from "@/lib/current-user";
import { listFiledByUser } from "@/lib/complaints";
import { categoryLabel, statusLabel } from "@/lib/categories";
import { formatDateTime } from "@/lib/format";
import { canFileOnBehalf } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export default async function FiledComplaintsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!canFileOnBehalf(user)) redirect("/dashboard");
  const items = await listFiledByUser(user);
  return (
    <>
      <h1>Filed complaints</h1>
      <p className="muted">
        Status of the complaints the Student Council filed for students. Student details, evidence and officers&apos; notes
        stay confidential with the responsible office. Bullying, discrimination and harassment complaints are not listed here;
        the student tracks them with their own key.
      </p>
      <p>
        <Link className="btn" href="/dashboard/file">
          File a complaint for a student
        </Link>
      </p>
      {items.length === 0 ? (
        <p className="card">No complaints filed yet.</p>
      ) : (
        items.map((item) => (
          <article className="card" key={item.trackingNumber} style={{ marginBottom: "1rem" }}>
            <h2 style={{ marginTop: 0 }}>
              <code>{item.trackingNumber}</code> {item.subject}
            </h2>
            <p className="muted">Student: {item.studentName ?? "name hidden (no consent to share with the Council)"}</p>
            <p>
              <StatusBadge status={item.status} /> {categoryLabel(item.category)} · {item.departmentName}, {item.facultyName}
            </p>
            <p className="muted">
              Filed {formatDateTime(item.createdAt)} PKT · Target {formatDateTime(item.dueAt)} PKT
              {item.overdue ? " · Overdue" : ""}
            </p>
            {item.updates.length > 0 ? (
              <ol>
                {item.updates.map((event) => (
                  <li key={event.id}>
                    {formatDateTime(event.createdAt)} PKT
                    {event.toStatus ? ` · ${statusLabel(event.toStatus)}` : ""}
                    {event.publicMessage ? ` · ${event.publicMessage}` : ""}
                  </li>
                ))}
              </ol>
            ) : null}
          </article>
        ))
      )}
    </>
  );
}
