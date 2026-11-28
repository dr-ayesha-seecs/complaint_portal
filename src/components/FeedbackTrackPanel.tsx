"use client";

import { useState } from "react";
import { formatDateTime } from "@/lib/format";
import type { FeedbackStudentView } from "@/lib/feedback";

export function FeedbackTrackPanel() {
  const [trackingNumber, setTrackingNumber] = useState("");
  const [secretKey, setSecretKey] = useState("");
  const [view, setView] = useState<FeedbackStudentView | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function lookup(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    const response = await fetch("/api/feedback/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ trackingNumber, secretKey }),
    });
    const body = (await response.json().catch(() => null)) as (FeedbackStudentView & { error?: string }) | null;
    setPending(false);
    if (!response.ok || !body) {
      setView(null);
      setError(body?.error || "No feedback matched that reference and key.");
      return;
    }
    setView(body);
  }

  return (
    <div className="panel">
      <h1>Check your feedback</h1>
      <p>Enter the reference number (it starts with FB) and the secret key from your receipt. To track a complaint instead, use the complaint tracking page.</p>
      <form onSubmit={lookup} className="fields">
        {error ? (
          <div className="error-summary" role="alert">
            {error}
          </div>
        ) : null}
        <div className="field">
          <label htmlFor="trackingNumber">Reference number</label>
          <input id="trackingNumber" value={trackingNumber} onChange={(event) => setTrackingNumber(event.target.value)} autoComplete="off" required />
        </div>
        <div className="field">
          <label htmlFor="secretKey">Secret key</label>
          <input id="secretKey" value={secretKey} onChange={(event) => setSecretKey(event.target.value)} autoComplete="off" required />
        </div>
        <button className="btn" disabled={pending} type="submit">
          {pending ? "Checking…" : "Show status"}
        </button>
      </form>

      {view ? (
        <section className="section">
          <p>
            <strong>{view.trackingNumber}</strong> · {view.kindLabel}
          </p>
          <p>
            Status: <strong>{view.statusLabel}</strong>
            {view.acknowledgedAt ? ` · ${formatDateTime(view.acknowledgedAt)}` : ""}
          </p>
          <p>
            {view.facultyName} · {view.departmentName}
          </p>
          <p>Subject: {view.subject}</p>
          <p>Sent: {formatDateTime(view.createdAt)}</p>
          <h2>Replies</h2>
          {view.replies.length === 0 ? <p className="muted">No reply yet.</p> : null}
          <ol className="timeline">
            {view.replies.map((reply) => (
              <li key={reply.id}>
                <strong>{formatDateTime(reply.createdAt)}</strong>
                <p style={{ whiteSpace: "pre-wrap" }}>{reply.body}</p>
              </li>
            ))}
          </ol>
        </section>
      ) : null}
    </div>
  );
}
