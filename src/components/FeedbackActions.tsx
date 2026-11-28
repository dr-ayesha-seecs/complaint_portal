"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function FeedbackActions({ id, acknowledged }: { id: string; acknowledged: boolean }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [pending, setPending] = useState(false);

  async function send(payload: Record<string, unknown>) {
    setPending(true);
    setError("");
    setInfo("");
    const response = await fetch(`/api/feedback/${id}/actions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const body = (await response.json().catch(() => null)) as { error?: string } | null;
    setPending(false);
    if (!response.ok) {
      setError(body?.error || "The action could not be saved.");
      return false;
    }
    setInfo("Saved.");
    router.refresh();
    return true;
  }

  return (
    <div className="grid-2">
      <div className="card">
        <h2>Acknowledge</h2>
        {error ? <div className="error-summary">{error}</div> : null}
        {info ? <div className="banner info">{info}</div> : null}
        <p className="hint">Let the sender and the Student Council see that this feedback has been read. There is no deadline.</p>
        <button className="btn" style={{ marginTop: "0.8rem" }} type="button" disabled={pending || acknowledged} onClick={() => void send({ type: "acknowledge" })}>
          {acknowledged ? "Already acknowledged" : "Mark as acknowledged"}
        </button>
      </div>
      <form
        className="card fields"
        onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          void send({ type: "reply", message: String(new FormData(form).get("message") || "") }).then((ok) => {
            if (ok) form.reset();
          });
        }}
      >
        <h2>Reply</h2>
        <p className="hint">The sender can read your reply when they check their feedback, and it is emailed to them. A reply also marks the feedback as acknowledged.</p>
        <div className="field">
          <label htmlFor="feedback-reply">Reply note</label>
          <textarea id="feedback-reply" name="message" required minLength={3} maxLength={4000} />
        </div>
        <button className="btn" disabled={pending} type="submit">
          Send reply
        </button>
      </form>
    </div>
  );
}
