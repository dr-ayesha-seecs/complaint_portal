"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FEEDBACK_KINDS, FEEDBACK_KIND_IDS, PROGRAMME_SUGGESTIONS, SEMESTERS, semesterLabel, type FeedbackKind } from "@/lib/categories";
import { feedbackSchema } from "@/lib/validation";

type Org = { id: string; name: string; departments: { id: string; name: string }[] }[];

type Success = { trackingNumber: string; secretKey: string; emailed: boolean };

export function FeedbackForm({ org, turnstileSiteKey }: { org: Org; turnstileSiteKey: string }) {
  const searchParams = useSearchParams();
  const [kind, setKind] = useState("");
  const [facultyId, setFacultyId] = useState(org[0]?.id ?? "");
  const [departmentId, setDepartmentId] = useState(org[0]?.departments[0]?.id ?? "");
  const [error, setError] = useState("");
  const [fields, setFields] = useState<Record<string, string[]>>({});
  const [pending, setPending] = useState(false);
  const [success, setSuccess] = useState<Success | null>(null);
  const [companyWebsite, setCompanyWebsite] = useState("");
  const summaryRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!turnstileSiteKey) return;
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js";
    script.async = true;
    document.body.appendChild(script);
    return () => {
      script.remove();
    };
  }, [turnstileSiteKey]);

  useEffect(() => {
    const raw = searchParams.get("kind") || "";
    setKind(FEEDBACK_KIND_IDS.includes(raw as FeedbackKind) ? raw : "");
  }, [searchParams]);

  useEffect(() => {
    if (!error) return;
    const node = summaryRef.current;
    if (!node) return;
    node.scrollIntoView({ behavior: "smooth", block: "center" });
    node.focus();
  }, [error, fields]);

  const departments = useMemo(() => org.find((item) => item.id === facultyId)?.departments ?? [], [org, facultyId]);

  useEffect(() => {
    if (!departments.some((item) => item.id === departmentId)) setDepartmentId(departments[0]?.id ?? "");
  }, [departments, departmentId]);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setFields({});
    const form = new FormData(event.currentTarget);
    const payload = {
      kind,
      facultyId,
      departmentId,
      studentName: String(form.get("studentName") || ""),
      programme: String(form.get("programme") || ""),
      semester: String(form.get("semester") || ""),
      registrationNumber: String(form.get("registrationNumber") || ""),
      studentEmail: String(form.get("studentEmail") || ""),
      studentPhone: String(form.get("studentPhone") || ""),
      subject: String(form.get("subject") || ""),
      message: String(form.get("message") || ""),
      confirmPrivacy: form.get("confirmPrivacy") === "on",
      companyWebsite,
    };
    const parsed = feedbackSchema.safeParse(payload);
    if (!parsed.success) {
      const next: Record<string, string[]> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] || "form");
        next[key] = [...(next[key] || []), issue.message];
      }
      setFields(next);
      setError("Please correct the highlighted fields.");
      return;
    }
    const turnstile = form.get("cf-turnstile-response");
    setPending(true);
    try {
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ payload: parsed.data, turnstileToken: typeof turnstile === "string" ? turnstile : "" }),
      });
      const result = (await response.json().catch(() => null)) as (Success & { error?: string; fields?: Record<string, string[]> }) | null;
      if (!response.ok || !result || !result.trackingNumber) {
        setError(result?.error || "Your feedback could not be submitted. Please try again.");
        setFields(result?.fields || {});
        return;
      }
      setSuccess(result);
    } catch {
      setError("Your feedback could not be submitted. Please check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  if (success) {
    return (
      <article className="panel">
        <h1>Thank you for your feedback</h1>
        <p>Save both values below. This page will not show the secret key again.</p>
        <div className="secret-box">
          <p>
            Reference number
            <br />
            <code>{success.trackingNumber}</code>
          </p>
          <p>
            Secret key
            <br />
            <code>{success.secretKey}</code>
          </p>
        </div>
        <p style={{ marginTop: "1rem" }}>
          {success.emailed
            ? "A receipt, including the key, has been sent or queued to the email address you gave."
            : "No receipt email could be queued. The key exists only in this message."}
        </p>
        <p>The head of the department or office and the Student Council have been sent a copy. You can check later whether it has been acknowledged, and read any reply.</p>
        <p>
          <Link className="btn" href="/feedback/track">
            Check this feedback
          </Link>
        </p>
      </article>
    );
  }

  return (
    <form className="panel" onSubmit={onSubmit} noValidate method="post" action="/feedback">
      <h1>Give feedback</h1>
      <p>
        Tell a department or office what is working, what could be better, or say thank you. This is for suggestions and
        appreciation. If something went wrong and you want it investigated, <Link href="/submit">file a complaint</Link> instead.
      </p>
      {error ? (
        <div className="error-summary" role="alert" tabIndex={-1} ref={summaryRef}>
          <strong>{error}</strong>
          {Object.entries(fields).map(([key, messages]) =>
            messages.map((message) => (
              <div key={`${key}-${message}`}>
                <a href={`#${key === "kind" ? "kind-group" : key}`}>{FIELD_LABELS[key] || key}</a>
                {": "}
                {message}
              </div>
            )),
          )}
        </div>
      ) : null}

      <fieldset>
        <legend id="kind-group">What kind of feedback is it?</legend>
        <div className="choice-grid">
          <div className="choice-group">
            {FEEDBACK_KINDS.map((item) => (
              <label className="choice" key={item.id}>
                <input type="radio" name="kind" value={item.id} checked={kind === item.id} onChange={() => setKind(item.id)} required />
                <span>
                  {item.en}
                  <small className="hint" style={{ display: "block" }}>
                    {item.hint}
                  </small>
                </span>
              </label>
            ))}
          </div>
        </div>
        {fieldMessage(fields, "kind")}
      </fieldset>

      <fieldset>
        <legend>About you</legend>
        <p className="banner info">Feedback is not anonymous. Your name, programme, semester, email, and mobile number are required so the department can reply. Only the people who receive the feedback can see them.</p>
        <div className="fields">
          <TextField id="studentName" label="Full name (required)" fields={fields} autoComplete="name" required />
          <div className="grid-2">
            <div className="field">
              <label htmlFor="programme">Programme (required)</label>
              <input id="programme" name="programme" list="programmes" required maxLength={160} aria-invalid={fields.programme?.length ? true : undefined} />
              <datalist id="programmes">
                {PROGRAMME_SUGGESTIONS.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
              {fieldMessage(fields, "programme")}
            </div>
            <div className="field">
              <label htmlFor="semester">Semester (required)</label>
              <select id="semester" name="semester" defaultValue="" required aria-invalid={fields.semester?.length ? true : undefined}>
                <option value="">Choose your semester</option>
                {SEMESTERS.map((item) => (
                  <option key={item} value={item}>
                    {semesterLabel(item)}
                  </option>
                ))}
              </select>
              {fieldMessage(fields, "semester")}
            </div>
          </div>
          <TextField id="studentEmail" label="Email (required)" type="email" fields={fields} autoComplete="email" required />
          <TextField id="studentPhone" label="Mobile number (required)" fields={fields} autoComplete="tel" required hint="Pakistani mobile, for example 03001234567." />
          <TextField id="registrationNumber" label="Registration / roll number" fields={fields} />
        </div>
      </fieldset>

      <fieldset>
        <legend>Who is it for?</legend>
        <div className="grid-2">
          <div className="field">
            <label htmlFor="facultyId">Faculty (required)</label>
            <select id="facultyId" value={facultyId} onChange={(event) => setFacultyId(event.target.value)} required>
              {org.map((faculty) => (
                <option key={faculty.id} value={faculty.id}>
                  {faculty.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="departmentId">Department or office (required)</label>
            <select id="departmentId" value={departmentId} onChange={(event) => setDepartmentId(event.target.value)} required>
              {departments.map((department) => (
                <option key={department.id} value={department.id}>
                  {department.name}
                </option>
              ))}
            </select>
            {fieldMessage(fields, "departmentId")}
          </div>
        </div>
        <p className="hint">The head of this department or office and the Student Council receive your feedback.</p>
      </fieldset>

      <fieldset>
        <legend>Your feedback</legend>
        <div className="fields">
          <TextField id="subject" label="Subject (required)" fields={fields} maxLength={180} />
          <div className="field">
            <label htmlFor="message">Feedback (required)</label>
            <textarea id="message" name="message" required minLength={20} maxLength={4000} aria-invalid={fields.message?.length ? true : undefined} />
            <span className="hint">Be specific: what you noticed and what you suggest. At least a sentence or two.</span>
            {fieldMessage(fields, "message")}
          </div>
        </div>
      </fieldset>

      <fieldset>
        <legend>Before you submit</legend>
        <label className="check">
          <input type="checkbox" name="confirmPrivacy" required />
          <span>
            I have read the <Link href="/privacy">privacy notice</Link>.
          </span>
        </label>
        {fieldMessage(fields, "confirmPrivacy")}
        <div className="hp" aria-hidden="true">
          <label htmlFor="companyWebsite">Company website</label>
          <input id="companyWebsite" value={companyWebsite} onChange={(event) => setCompanyWebsite(event.target.value)} tabIndex={-1} autoComplete="off" />
        </div>
        {turnstileSiteKey ? <div className="cf-turnstile" data-sitekey={turnstileSiteKey} style={{ margin: "0.8rem 0" }} /> : null}
        <button className="btn" type="submit" disabled={pending}>
          {pending ? "Sending…" : "Send feedback"}
        </button>
      </fieldset>
    </form>
  );
}

function TextField({
  id,
  label,
  type = "text",
  fields,
  hint,
  autoComplete,
  maxLength,
  required,
}: {
  id: string;
  label: string;
  type?: string;
  fields: Record<string, string[]>;
  hint?: string;
  autoComplete?: string;
  maxLength?: number;
  required?: boolean;
}) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} name={id} type={type} autoComplete={autoComplete} maxLength={maxLength} required={required} aria-required={required || undefined} aria-invalid={fields[id]?.length ? true : undefined} />
      {hint ? <span className="hint">{hint}</span> : null}
      {fieldMessage(fields, id)}
    </div>
  );
}

const FIELD_LABELS: Record<string, string> = {
  kind: "Type of feedback",
  facultyId: "Faculty",
  departmentId: "Department or office",
  studentName: "Full name",
  programme: "Programme",
  semester: "Semester",
  registrationNumber: "Registration / roll number",
  studentEmail: "Email",
  studentPhone: "Mobile number",
  subject: "Subject",
  message: "Feedback",
  confirmPrivacy: "Privacy notice",
};

function fieldMessage(fields: Record<string, string[]>, key: string) {
  const messages = fields[key];
  if (!messages?.length) return null;
  return (
    <span className="field-error" role="alert">
      {messages[0]}
    </span>
  );
}
