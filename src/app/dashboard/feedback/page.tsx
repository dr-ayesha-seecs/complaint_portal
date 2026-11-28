import Link from "next/link";
import { redirect } from "next/navigation";
import { listDirectory } from "@/lib/admin";
import { FEEDBACK_KINDS, FEEDBACK_STATUSES, feedbackKindLabel, feedbackStatusLabel } from "@/lib/categories";
import { getCurrentUser } from "@/lib/current-user";
import { listFeedback } from "@/lib/feedback";
import { formatDateTime } from "@/lib/format";
import { canRespondToFeedback, canViewFeedback } from "@/lib/rbac";

export const dynamic = "force-dynamic";

function one(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] || "" : value || "";
}

export default async function FeedbackListPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!canViewFeedback(user)) redirect("/dashboard");
  const params = await searchParams;
  const filters = {
    q: one(params.q),
    kind: one(params.kind),
    status: one(params.status),
    facultyId: one(params.facultyId),
    departmentId: one(params.departmentId),
    from: one(params.from),
    to: one(params.to),
    page: Number(one(params.page) || 1),
  };
  const result = await listFeedback(user, filters);
  const directory = await listDirectory();
  const pages = Math.max(1, Math.ceil(result.total / result.pageSize));
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (key !== "page" && value) query.set(key, String(value));
  }
  const scopeNote =
    user.role === "vice_chancellor" || user.role === "student_council"
      ? "You can see all feedback sent to the university."
      : "You can see feedback sent to your own faculty or department.";

  return (
    <>
      <h1>Feedback</h1>
      <p className="muted">
        {scopeNote} Feedback has no deadline and is never escalated.{" "}
        {canRespondToFeedback(user) ? "You can acknowledge it and reply." : "You can read it, but only heads acknowledge and reply."}
      </p>
      <form className="filters" method="get">
        <div className="field">
          <label htmlFor="q">Search</label>
          <input id="q" name="q" defaultValue={filters.q} placeholder="Reference, name, subject" />
        </div>
        <div className="field">
          <label htmlFor="kind">Type</label>
          <select id="kind" name="kind" defaultValue={filters.kind}>
            <option value="">All</option>
            {FEEDBACK_KINDS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.en}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="status">Status</label>
          <select id="status" name="status" defaultValue={filters.status}>
            <option value="">All</option>
            {FEEDBACK_STATUSES.map((status) => (
              <option key={status} value={status}>
                {feedbackStatusLabel(status)}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="facultyId">Faculty</label>
          <select id="facultyId" name="facultyId" defaultValue={filters.facultyId}>
            <option value="">All</option>
            {directory.map((faculty) => (
              <option key={faculty.id} value={faculty.id}>
                {faculty.name}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="departmentId">Department</label>
          <select id="departmentId" name="departmentId" defaultValue={filters.departmentId}>
            <option value="">All</option>
            {directory.flatMap((faculty) =>
              faculty.departments.map((department) => (
                <option key={department.id} value={department.id}>
                  {department.name}
                </option>
              )),
            )}
          </select>
        </div>
        <div className="field">
          <label htmlFor="from">From</label>
          <input id="from" name="from" type="date" defaultValue={filters.from} />
        </div>
        <div className="field">
          <label htmlFor="to">To</label>
          <input id="to" name="to" type="date" defaultValue={filters.to} />
        </div>
        <button className="btn" type="submit">
          Apply filters
        </button>
      </form>
      <div className="actions">
        <Link href="/dashboard/feedback">Clear</Link>
      </div>
      <p className="muted">
        {result.total} feedback message{result.total === 1 ? "" : "s"}
      </p>
      <div className="table-wrap">
        <table className="responsive">
          <thead>
            <tr>
              <th>Reference</th>
              <th>Subject</th>
              <th>Where</th>
              <th>From</th>
              <th>Status</th>
              <th>Sent</th>
            </tr>
          </thead>
          <tbody>
            {result.items.map((item) => (
              <tr key={item.id}>
                <td data-label="Reference">
                  <Link href={`/dashboard/feedback/${item.id}`}>{item.trackingNumber}</Link>
                </td>
                <td data-label="Subject">
                  {item.subject}
                  <span className="sub">{feedbackKindLabel(item.kind)}</span>
                </td>
                <td data-label="Where">
                  {item.departmentName}
                  <span className="sub">{item.facultyName}</span>
                </td>
                <td data-label="From">{item.studentName}</td>
                <td data-label="Status">
                  <span className={`badge ${item.status === "new" ? "open" : "done"}`}>{feedbackStatusLabel(item.status)}</span>
                  {item.replyCount > 0 ? <span className="sub">{item.replyCount} repl{item.replyCount === 1 ? "y" : "ies"}</span> : null}
                </td>
                <td data-label="Sent">{formatDateTime(item.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {result.items.length === 0 ? <p>No feedback matches these filters.</p> : null}
      <p className="section">
        Page {result.page} of {pages}.{" "}
        {result.page > 1 ? <Link href={`/dashboard/feedback?${query.toString()}&page=${result.page - 1}`}>Previous</Link> : null}{" "}
        {result.page < pages ? <Link href={`/dashboard/feedback?${query.toString()}&page=${result.page + 1}`}>Next</Link> : null}
      </p>
    </>
  );
}
