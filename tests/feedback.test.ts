import fs from "fs";
import path from "path";
import { beforeAll, describe, expect, it } from "vitest";
import { FEEDBACK_KINDS, feedbackKindLabel } from "../src/lib/categories";
import { feedbackReceiptEmail, feedbackReplyEmail, feedbackStaffEmail, SYSTEM_GENERATED_FOOTER } from "../src/lib/email-templates";
import {
  canAccessFeedback,
  canRespondToFeedback,
  canViewFeedback,
  feedbackScopeClause,
  type SessionUser,
} from "../src/lib/rbac";
import { buildFeedbackRecipientList } from "../src/lib/routing";
import { FEEDBACK_MIGRATION_STATEMENTS } from "../src/lib/schema";
import { feedbackSchema } from "../src/lib/validation";

const dbPath = path.join(process.cwd(), "data", "vitest-feedback.db");

const base = {
  kind: "suggestion" as const,
  facultyId: "foc",
  departmentId: "foc-cs",
  studentName: "Feedback Student",
  programme: "BS Computer Science",
  semester: "4" as const,
  registrationNumber: "",
  studentEmail: "feedback.student@example.com",
  studentPhone: "03001234567",
  subject: "Add more power sockets in the lab",
  message: "The computer lab has too few sockets, so laptops run out of battery during long practical sessions.",
  confirmPrivacy: true,
  companyWebsite: "",
};

const user = (role: SessionUser["role"], extra: Partial<SessionUser> = {}): SessionUser => ({
  id: `${role}-1`,
  email: `${role}@mnsuam.edu.pk`,
  name: role,
  role,
  facultyId: null,
  departmentId: null,
  active: true,
  ...extra,
});

beforeAll(async () => {
  // A separate database file, and no outbound mail of any kind.
  process.env.TURSO_DATABASE_URL = `file:${dbPath}`;
  delete process.env.SMTP_HOST;
  delete process.env.RESEND_API_KEY;
  delete process.env.STUDENT_COUNCIL_EMAIL;
  const { resetClient } = await import("../src/lib/db");
  await resetClient();
  for (const suffix of ["", "-wal", "-shm"]) fs.rmSync(dbPath + suffix, { force: true });
});

describe("feedback validation", () => {
  it("offers exactly the five requested types", () => {
    expect(FEEDBACK_KINDS.map((item) => item.en)).toEqual([
      "Suggestion",
      "Appreciation",
      "Course or teaching feedback",
      "Facilities or services feedback",
      "General",
    ]);
    expect(feedbackKindLabel("course_teaching")).toBe("Course or teaching feedback");
  });

  it("accepts a complete named feedback message for every type", () => {
    for (const item of FEEDBACK_KINDS) expect(feedbackSchema.safeParse({ ...base, kind: item.id }).success).toBe(true);
  });

  it("is not anonymous: name, programme, semester, email and mobile are required", () => {
    for (const patch of [
      { studentName: "" },
      { studentName: "  " },
      { programme: "" },
      { semester: "" },
      { studentEmail: "" },
      { studentEmail: "not-an-email" },
      { studentPhone: "" },
      { studentPhone: "12345" },
    ]) {
      expect(feedbackSchema.safeParse({ ...base, ...patch }).success, JSON.stringify(patch)).toBe(false);
    }
  });

  it("rejects an unknown type, a missing privacy confirmation, too-short text and the spam trap", () => {
    expect(feedbackSchema.safeParse({ ...base, kind: "complaint" }).success).toBe(false);
    expect(feedbackSchema.safeParse({ ...base, kind: "" }).success).toBe(false);
    expect(feedbackSchema.safeParse({ ...base, confirmPrivacy: false }).success).toBe(false);
    expect(feedbackSchema.safeParse({ ...base, message: "Too short" }).success).toBe(false);
    expect(feedbackSchema.safeParse({ ...base, companyWebsite: "http://spam.example" }).success).toBe(false);
    expect(feedbackSchema.safeParse({ ...base, registrationNumber: "bad number!" }).success).toBe(false);
  });
});

describe("feedback routing", () => {
  it("goes to the head and the Student Council only, with no Registrar, Dean or VC copy", () => {
    const list = buildFeedbackRecipientList({
      headEmail: "salman.qadri@mnsuam.edu.pk",
      deanEmail: "dean@mnsuam.edu.pk",
      deanOfficeEmail: "dean.foc@mnsuam.edu.pk",
      councilEmail: "student.council@mnsuam.edu.pk",
    });
    expect(list.map((item) => [item.email, item.role])).toEqual([
      ["salman.qadri@mnsuam.edu.pk", "head"],
      ["student.council@mnsuam.edu.pk", "student_council"],
    ]);
  });

  it("falls back to the dean (the Registrar for offices) only while no head address is confirmed", () => {
    const list = buildFeedbackRecipientList({
      headEmail: "placeholder+admin-hostel-chair@mnsuam.invalid",
      deanEmail: "registrar@mnsuam.edu.pk",
      councilEmail: "student.council@mnsuam.edu.pk",
    });
    expect(list.map((item) => item.email)).toEqual([
      "placeholder+admin-hostel-chair@mnsuam.invalid",
      "registrar@mnsuam.edu.pk",
      "student.council@mnsuam.edu.pk",
    ]);
    expect(list[0].placeholder).toBe(true);
  });

  it("does not list the same address twice", () => {
    const list = buildFeedbackRecipientList({ headEmail: "Student.Council@mnsuam.edu.pk", councilEmail: "student.council@mnsuam.edu.pk" });
    expect(list).toHaveLength(1);
  });
});

describe("feedback emails", () => {
  it("carries the system-generated footer, the FB reference, and no escalation or deadline", () => {
    const staff = feedbackStaffEmail({
      role: "head",
      trackingNumber: "FB-2026-ABCD2345",
      kind: "appreciation",
      subject: "Thank you",
      message: "x".repeat(600),
      departmentName: "Department of Computer Science",
      facultyName: "Faculty of Computing",
      appUrl: "https://complaints.mnsuam.edu.pk",
    });
    expect(staff.subject).toBe("Student feedback FB-2026-ABCD2345 — Appreciation");
    expect(staff.text).toContain(SYSTEM_GENERATED_FOOTER);
    expect(staff.text).toContain("no deadline or escalation");
    expect(staff.text).not.toMatch(/due|escalated to|Vice Chancellor/i);
    expect(staff.text).toContain("…");
    const receipt = feedbackReceiptEmail({ trackingNumber: "FB-2026-ABCD2345", secretKey: "KEY", kind: "general", appUrl: "https://x" });
    const reply = feedbackReplyEmail({ trackingNumber: "FB-2026-ABCD2345", message: "Thanks, noted.", appUrl: "https://x" });
    expect(receipt.text).toContain(SYSTEM_GENERATED_FOOTER);
    expect(reply.text).toContain(SYSTEM_GENERATED_FOOTER);
    expect(receipt.text).toContain("/feedback/track");
  });
});

describe("feedback access rules", () => {
  const scoped = { facultyId: "foc", departmentId: "foc-cs" };
  const elsewhere = { facultyId: "fvas", departmentId: "fvas-poultry" };

  it("shows heads their own unit, and the Student Council and Vice Chancellor everything", () => {
    const dean = user("dean", { facultyId: "foc" });
    const chair = user("chairperson", { facultyId: "foc", departmentId: "foc-cs" });
    const staff = user("staff", { facultyId: "foc", departmentId: "foc-cs" });
    for (const [person, mine, other] of [
      [dean, scoped, elsewhere],
      [chair, scoped, { facultyId: "foc", departmentId: "foc-aids" }],
      [staff, scoped, { facultyId: "foc", departmentId: "foc-aids" }],
    ] as const) {
      expect(canAccessFeedback(person, mine)).toBe(true);
      expect(canAccessFeedback(person, other)).toBe(false);
    }
    for (const person of [user("student_council"), user("vice_chancellor")]) {
      expect(canAccessFeedback(person, scoped)).toBe(true);
      expect(canAccessFeedback(person, elsewhere)).toBe(true);
      expect(feedbackScopeClause(person).sql).toBe("1 = 1");
    }
    expect(feedbackScopeClause(chair).args).toEqual(["foc-cs"]);
    expect(feedbackScopeClause(dean).args).toEqual(["foc"]);
  });

  it("hides feedback from administrators, the harassment committee and inactive accounts", () => {
    for (const person of [user("admin"), user("harassment_focal"), user("vice_chancellor", { active: false })]) {
      expect(canViewFeedback(person)).toBe(false);
      expect(canAccessFeedback(person, scoped)).toBe(false);
      expect(feedbackScopeClause(person).sql).toBe("0 = 1");
    }
  });

  it("lets only heads acknowledge and reply", () => {
    expect(canRespondToFeedback(user("dean", { facultyId: "foc" }))).toBe(true);
    expect(canRespondToFeedback(user("chairperson", { facultyId: "foc", departmentId: "foc-cs" }))).toBe(true);
    expect(canRespondToFeedback(user("staff"))).toBe(true);
    expect(canRespondToFeedback(user("student_council"))).toBe(false);
    expect(canRespondToFeedback(user("vice_chancellor"))).toBe(false);
    expect(canRespondToFeedback(user("admin"))).toBe(false);
    expect(canRespondToFeedback(user("dean", { active: false }))).toBe(false);
  });
});

describe("feedback migration", () => {
  it("is idempotent and recorded as 005_feedback", async () => {
    const { ensureDatabase, getClient } = await import("../src/lib/db");
    await ensureDatabase();
    const db = getClient();
    for (let round = 0; round < 2; round += 1) {
      for (const statement of FEEDBACK_MIGRATION_STATEMENTS) await db.execute(statement);
    }
    expect(FEEDBACK_MIGRATION_STATEMENTS.every((statement) => /IF NOT EXISTS/.test(statement))).toBe(true);
    const migrations = await db.execute("SELECT id FROM schema_migrations ORDER BY id");
    expect(migrations.rows.map((row) => String(row.id))).toContain("005_feedback");
    const tables = await db.execute("SELECT name FROM sqlite_master WHERE type = 'table' AND name LIKE 'feedback%' ORDER BY name");
    expect(tables.rows.map((row) => String(row.name))).toEqual(["feedback", "feedback_replies"]);
  });
});

describe("feedback flow", () => {
  it("stores feedback, notifies the head and Council only, enforces access, and records replies", async () => {
    const { submitFeedback, trackFeedback, listFeedback, getFeedbackForUser, applyFeedbackAction, feedbackSummary } = await import("../src/lib/feedback");
    const { insertUser } = await import("../src/lib/auth");
    const { getClient } = await import("../src/lib/db");
    const { HttpError } = await import("../src/lib/http");
    const db = getClient();

    const complaintsBefore = Number((await db.execute("SELECT COUNT(*) AS n FROM complaints")).rows[0].n);
    await expect(submitFeedback({ ...base, studentName: "" }, { ip: "127.0.0.60", appUrl: "http://localhost:3000" })).rejects.toMatchObject({ status: 400 });
    expect(Number((await db.execute("SELECT COUNT(*) AS n FROM feedback")).rows[0].n)).toBe(0);

    const created = await submitFeedback(base, { ip: "127.0.0.61", appUrl: "http://localhost:3000" });
    expect(created.trackingNumber).toMatch(/^FB-\d{4}-[A-Z2-9]{8}$/);
    expect(created.secretKey.length).toBeGreaterThan(8);
    expect(created.emailed).toBe(true);

    // Complaint tables are untouched and the secret is stored only as a hash.
    expect(Number((await db.execute("SELECT COUNT(*) AS n FROM complaints")).rows[0].n)).toBe(complaintsBefore);
    const stored = await db.execute({ sql: "SELECT * FROM feedback WHERE tracking_number = ?", args: [created.trackingNumber] });
    const row = stored.rows[0];
    expect(String(row.secret_key_hash)).not.toContain(created.secretKey);
    expect(String(row.status)).toBe("new");
    expect(String(row.student_name)).toBe("Feedback Student");
    expect(String(row.student_email)).toBe("feedback.student@example.com");
    const id = String(row.id);

    // Mail log (log-only mode, nothing was sent): head, Student Council, and the sender's receipt.
    const mail = await db.execute({ sql: "SELECT to_address, subject, provider, status FROM mail_log WHERE complaint_id = ? ORDER BY created_at", args: [id] });
    const recipients = mail.rows.map((item) => String(item.to_address)).sort();
    expect(recipients).toEqual(["feedback.student@example.com", "salman.qadri@mnsuam.edu.pk", "student.council@mnsuam.edu.pk"].sort());
    expect(mail.rows.every((item) => String(item.provider) === "noop" && String(item.status) === "logged")).toBe(true);
    expect(recipients.some((address) => /registrar|dean|vc@/i.test(address))).toBe(false);

    // The sender can check it with the reference and key, but not with a wrong key.
    const view = await trackFeedback(created.trackingNumber, created.secretKey, "127.0.0.62");
    expect(view.status).toBe("new");
    expect(view.replies).toEqual([]);
    await expect(trackFeedback(created.trackingNumber, "WRONGKEY", "127.0.0.62")).rejects.toBeInstanceOf(HttpError);
    await expect(trackFeedback("MNS-2026-ABCDEFGH", created.secretKey, "127.0.0.62")).rejects.toBeInstanceOf(HttpError);

    // Accounts.
    const make = (email: string, role: SessionUser["role"], facultyId: string | null, departmentId: string | null) =>
      insertUser({ email, name: `${email.split("@")[0]} user`, password: "Feedback_Test_2026", role, facultyId, departmentId });
    const chairCs = await make("salman.qadri@mnsuam.edu.pk", "chairperson", "foc", "foc-cs");
    const chairAids = await make("chair.aids@mnsuam.edu.pk", "chairperson", "foc", "foc-aids");
    const deanFoc = await make("dean.foc.test@mnsuam.edu.pk", "dean", "foc", null);
    const deanFvas = await make("dean.fvas.test@mnsuam.edu.pk", "dean", "fvas", null);
    const council = await make("student.council@mnsuam.edu.pk", "student_council", null, null);
    const vc = await make("vc@mnsuam.edu.pk", "vice_chancellor", null, null);
    const admin = await make("ramsha.ahmad@mnsuam.edu.pk", "admin", null, null);
    const focal = await make("somiya.ambreen@mnsuam.edu.pk", "harassment_focal", null, null);

    // Visibility.
    for (const allowed of [chairCs, deanFoc, council, vc]) {
      const list = await listFeedback(allowed, {});
      expect(list.total, allowed.email).toBe(1);
      expect(list.items[0].trackingNumber).toBe(created.trackingNumber);
      expect((await getFeedbackForUser(allowed, id)).studentName).toBe("Feedback Student");
    }
    for (const denied of [chairAids, deanFvas]) {
      expect((await listFeedback(denied, {})).total, denied.email).toBe(0);
      await expect(getFeedbackForUser(denied, id)).rejects.toMatchObject({ status: 404 });
    }
    for (const blocked of [admin, focal]) {
      await expect(listFeedback(blocked, {})).rejects.toMatchObject({ status: 403 });
      await expect(getFeedbackForUser(blocked, id)).rejects.toMatchObject({ status: 404 });
      expect((await feedbackSummary(blocked)).total).toBe(0);
    }
    expect((await listFeedback(council, { kind: "appreciation" })).total).toBe(0);
    expect((await listFeedback(council, { kind: "suggestion", q: "sockets" })).total).toBe(1);
    expect((await listFeedback(council, { status: "acknowledged" })).total).toBe(0);
    expect((await feedbackSummary(chairCs))).toMatchObject({ total: 1, newCount: 1 });

    // Only heads in scope can act.
    await expect(applyFeedbackAction(council, id, { type: "acknowledge" }, "http://localhost:3000")).rejects.toMatchObject({ status: 403 });
    await expect(applyFeedbackAction(vc, id, { type: "reply", message: "Noted, thanks." }, "http://localhost:3000")).rejects.toMatchObject({ status: 403 });
    await expect(applyFeedbackAction(chairAids, id, { type: "acknowledge" }, "http://localhost:3000")).rejects.toMatchObject({ status: 404 });
    await expect(applyFeedbackAction(admin, id, { type: "acknowledge" }, "http://localhost:3000")).rejects.toMatchObject({ status: 404 });

    await applyFeedbackAction(chairCs, id, { type: "acknowledge" }, "http://localhost:3000");
    const acknowledged = await getFeedbackForUser(council, id);
    expect(acknowledged.status).toBe("acknowledged");
    expect(acknowledged.acknowledgedByName).toBe("salman.qadri user");
    await expect(applyFeedbackAction(chairCs, id, { type: "acknowledge" }, "http://localhost:3000")).rejects.toMatchObject({ status: 400 });
    expect((await feedbackSummary(council))).toMatchObject({ total: 1, newCount: 0 });

    await expect(applyFeedbackAction(chairCs, id, { type: "reply", message: "x" }, "http://localhost:3000")).rejects.toMatchObject({ status: 400 });
    await applyFeedbackAction(chairCs, id, { type: "reply", message: "Thank you. We will add sockets next semester." }, "http://localhost:3000");
    const replied = await getFeedbackForUser(vc, id);
    expect(replied.replies).toHaveLength(1);
    expect(replied.replies[0].authorName).toBe("salman.qadri user");
    const after = await trackFeedback(created.trackingNumber, created.secretKey, "127.0.0.63");
    expect(after.status).toBe("acknowledged");
    expect(after.replies.map((reply) => reply.body)).toEqual(["Thank you. We will add sockets next semester."]);
    // The public view never names the staff member.
    expect(JSON.stringify(after)).not.toContain("salman.qadri user");
    const replyMail = await db.execute({ sql: "SELECT to_address FROM mail_log WHERE complaint_id = ? AND subject LIKE 'Reply to your feedback%'", args: [id] });
    expect(replyMail.rows.map((item) => String(item.to_address))).toEqual(["feedback.student@example.com"]);

    // Feedback has no escalation or deadlines: nothing is scheduled and no complaint was created.
    const columns = (await db.execute("PRAGMA table_info(feedback)")).rows.map((item) => String(item.name));
    expect(columns.some((name) => /due|escalat|sla/i.test(name))).toBe(false);
    expect(Number((await db.execute("SELECT COUNT(*) AS n FROM complaints")).rows[0].n)).toBe(complaintsBefore);

    // Clean up so repeated runs start from an empty feedback table.
    await db.execute("DELETE FROM feedback_replies");
    await db.execute("DELETE FROM feedback");
  });

  it("falls back to the Registrar for an office with no confirmed head address, still copying the Council", async () => {
    const { submitFeedback } = await import("../src/lib/feedback");
    const { getClient } = await import("../src/lib/db");
    const db = getClient();
    const created = await submitFeedback(
      { ...base, kind: "facilities_services", facultyId: "admin", departmentId: "admin-hostel", subject: "Hostel water cooler is broken" },
      { ip: "127.0.0.64", appUrl: "http://localhost:3000" },
    );
    const row = await db.execute({ sql: "SELECT id FROM feedback WHERE tracking_number = ?", args: [created.trackingNumber] });
    const mail = await db.execute({ sql: "SELECT to_address FROM mail_log WHERE complaint_id = ?", args: [String(row.rows[0].id)] });
    const recipients = mail.rows.map((item) => String(item.to_address));
    expect(recipients).toContain("registrar@mnsuam.edu.pk");
    expect(recipients).toContain("student.council@mnsuam.edu.pk");
    expect(recipients).toContain("feedback.student@example.com");
  });
});
