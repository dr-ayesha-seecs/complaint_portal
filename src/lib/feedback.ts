import { randomUUID } from "crypto";
import { audit } from "./audit";
import { ensureDatabase, getClient } from "./db";
import { loadPlace } from "./complaints";
import { feedbackKindLabel, feedbackStatusLabel, FEEDBACK_KIND_IDS, type FeedbackStatus } from "./categories";
import { feedbackReceiptEmail, feedbackReplyEmail, feedbackStaffEmail } from "./email-templates";
import { HttpError } from "./http";
import { generateFeedbackNumber, generateSecret, hashIp, hashSecret, verifySecret } from "./ids";
import { deliverEmail } from "./mailer";
import { assertRateLimit } from "./rate-limit";
import {
  canAccessFeedback,
  canRespondToFeedback,
  canViewFeedback,
  feedbackScopeClause,
  type SessionUser,
} from "./rbac";
import { integer, requiredText, text, type SqlRow } from "./rows";
import { buildFeedbackRecipientList } from "./routing";
import { deanOfficeMailbox, studentCouncilEmail } from "@/data/contacts";
import { karachiEndIso, karachiStartIso } from "./sla";
import { verifyTurnstile } from "./turnstile";
import { feedbackSchema, fieldErrorsFromZod, normalizePhone } from "./validation";

export type FeedbackRecord = {
  id: string;
  trackingNumber: string;
  kind: string;
  status: FeedbackStatus;
  facultyId: string;
  departmentId: string;
  programme: string;
  semester: string;
  subject: string;
  message: string;
  studentName: string;
  registrationNumber: string | null;
  studentEmail: string;
  studentPhone: string;
  createdAt: string;
  updatedAt: string;
  acknowledgedAt: string | null;
  acknowledgedBy: string | null;
};

export type FeedbackReply = { id: string; body: string; createdAt: string; authorName: string; authorRole: string };

export type FeedbackDetail = FeedbackRecord & {
  facultyName: string;
  departmentName: string;
  acknowledgedByName: string | null;
  replies: FeedbackReply[];
};

export type FeedbackListItem = {
  id: string;
  trackingNumber: string;
  kind: string;
  status: FeedbackStatus;
  subject: string;
  studentName: string;
  facultyName: string;
  departmentName: string;
  createdAt: string;
  replyCount: number;
};

export type FeedbackFilters = {
  q?: string;
  kind?: string;
  status?: string;
  facultyId?: string;
  departmentId?: string;
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
};

/** What the sender sees when they look their feedback up with the reference and secret key. */
export type FeedbackStudentView = {
  trackingNumber: string;
  kind: string;
  kindLabel: string;
  status: FeedbackStatus;
  statusLabel: string;
  subject: string;
  message: string;
  facultyName: string;
  departmentName: string;
  createdAt: string;
  acknowledgedAt: string | null;
  replies: { id: string; body: string; createdAt: string }[];
};

const SELECT_FEEDBACK = `
  fb.id, fb.tracking_number, fb.kind, fb.status, fb.faculty_id, fb.department_id, fb.programme, fb.semester,
  fb.subject, fb.message, fb.student_name, fb.registration_number, fb.student_email, fb.student_phone,
  fb.created_at, fb.updated_at, fb.acknowledged_at, fb.acknowledged_by
`;

function mapFeedback(row: SqlRow): FeedbackRecord {
  return {
    id: requiredText(row, "id"),
    trackingNumber: requiredText(row, "tracking_number"),
    kind: requiredText(row, "kind"),
    status: requiredText(row, "status") === "acknowledged" ? "acknowledged" : "new",
    facultyId: requiredText(row, "faculty_id"),
    departmentId: requiredText(row, "department_id"),
    programme: requiredText(row, "programme"),
    semester: requiredText(row, "semester"),
    subject: requiredText(row, "subject"),
    message: requiredText(row, "message"),
    studentName: requiredText(row, "student_name"),
    registrationNumber: text(row, "registration_number"),
    studentEmail: requiredText(row, "student_email"),
    studentPhone: requiredText(row, "student_phone"),
    createdAt: requiredText(row, "created_at"),
    updatedAt: requiredText(row, "updated_at"),
    acknowledgedAt: text(row, "acknowledged_at"),
    acknowledgedBy: text(row, "acknowledged_by"),
  };
}

function blankToNull(value: string | undefined): string | null {
  const trimmed = value?.trim() ?? "";
  return trimmed ? trimmed : null;
}

async function uniqueFeedbackNumber(now: Date): Promise<string> {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const tracking = generateFeedbackNumber(now);
    const existing = await getClient().execute({ sql: "SELECT 1 AS n FROM feedback WHERE tracking_number = ?", args: [tracking] });
    if (existing.rows.length === 0) return tracking;
  }
  throw new HttpError(500, "Could not allocate a reference number. Please try again.");
}

/** Feedback submissions allowed per IP per hour. */
export const FEEDBACK_SUBMIT_LIMIT = 5;

export async function submitFeedback(
  raw: unknown,
  ctx: { ip: string; appUrl: string; turnstileToken?: string },
): Promise<{ trackingNumber: string; secretKey: string; emailed: boolean }> {
  await ensureDatabase();
  // Count every feedback attempt per IP, including invalid ones, before any validation.
  await assertRateLimit(`feedback:${hashIp(ctx.ip) ?? ctx.ip}`, FEEDBACK_SUBMIT_LIMIT, 60 * 60 * 1000);
  await verifyTurnstile(ctx.turnstileToken, ctx.ip);
  const parsed = feedbackSchema.safeParse(raw);
  if (!parsed.success) {
    throw new HttpError(400, "Please correct the highlighted fields.", fieldErrorsFromZod(parsed.error));
  }
  const input = parsed.data;
  if (!(FEEDBACK_KIND_IDS as readonly string[]).includes(input.kind)) {
    throw new HttpError(400, "Choose the type of feedback.");
  }
  const ipHash = hashIp(ctx.ip);

  const place = await loadPlace(input.facultyId, input.departmentId);
  const now = new Date();
  const createdAt = now.toISOString();
  const trackingNumber = await uniqueFeedbackNumber(now);
  const secretKey = generateSecret();
  const id = randomUUID();
  const email = input.studentEmail.trim().toLowerCase();
  const subject = input.subject.trim();
  const message = input.message.trim();

  await getClient().execute({
    sql: `INSERT INTO feedback (
      id, tracking_number, secret_key_hash, kind, status, faculty_id, department_id, programme, semester,
      subject, message, student_name, registration_number, student_email, student_phone,
      created_at, updated_at, ip_hash
    ) VALUES (?, ?, ?, ?, 'new', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      id,
      trackingNumber,
      hashSecret(secretKey),
      input.kind,
      place.facultyId,
      place.departmentId,
      input.programme.trim(),
      input.semester,
      subject,
      message,
      input.studentName.trim(),
      blankToNull(input.registrationNumber)?.toUpperCase() ?? null,
      email,
      normalizePhone(input.studentPhone),
      createdAt,
      createdAt,
      ipHash,
    ],
  });
  await audit({
    action: "feedback_created",
    entity: "feedback",
    entityId: id,
    ipHash,
    meta: { kind: input.kind, trackingNumber },
  });

  // The head of the department or office plus the Student Council. No escalation, no CC list.
  const recipients = buildFeedbackRecipientList({
    headEmail: place.chairEmail,
    deanEmail: place.deanEmail,
    deanOfficeEmail: deanOfficeMailbox(place.facultyId),
    councilEmail: studentCouncilEmail(),
  });
  for (const recipient of recipients) {
    const mail = feedbackStaffEmail({
      role: recipient.role,
      trackingNumber,
      kind: input.kind,
      subject,
      message,
      departmentName: place.departmentName,
      facultyName: place.facultyName,
      appUrl: ctx.appUrl,
    });
    await deliverEmail({ to: recipient.email, subject: mail.subject, text: mail.text, complaintId: id });
  }

  const receipt = feedbackReceiptEmail({ trackingNumber, secretKey, kind: input.kind, appUrl: ctx.appUrl });
  const result = await deliverEmail({ to: email, subject: receipt.subject, text: receipt.text, complaintId: id });
  return { trackingNumber, secretKey, emailed: result === "sent" || result === "logged" };
}

const NOT_FOUND = "No feedback matched that reference and key.";

export async function trackFeedback(trackingNumber: string, secret: string, ip: string): Promise<FeedbackStudentView> {
  await ensureDatabase();
  const ipHash = hashIp(ip);
  await assertRateLimit(`track:${ipHash ?? ip}`, 12, 15 * 60 * 1000);
  const row = await getClient().execute({
    sql: `SELECT ${SELECT_FEEDBACK}, fb.secret_key_hash FROM feedback fb WHERE fb.tracking_number = ?`,
    args: [trackingNumber.trim().toUpperCase()],
  });
  const first = row.rows[0] as SqlRow | undefined;
  if (!first || !verifySecret(secret, requiredText(first, "secret_key_hash"))) {
    await audit({ action: "track_failed", entity: "feedback", ipHash, meta: { trackingNumber: trackingNumber.trim().toUpperCase() } });
    throw new HttpError(404, NOT_FOUND);
  }
  const record = mapFeedback(first);
  const place = await loadPlace(record.facultyId, record.departmentId);
  const replies = await listReplies(record.id);
  return {
    trackingNumber: record.trackingNumber,
    kind: record.kind,
    kindLabel: feedbackKindLabel(record.kind),
    status: record.status,
    statusLabel: feedbackStatusLabel(record.status),
    subject: record.subject,
    message: record.message,
    facultyName: place.facultyName,
    departmentName: place.departmentName,
    createdAt: record.createdAt,
    acknowledgedAt: record.acknowledgedAt,
    replies: replies.map((reply) => ({ id: reply.id, body: reply.body, createdAt: reply.createdAt })),
  };
}

async function listReplies(feedbackId: string): Promise<FeedbackReply[]> {
  const rows = await getClient().execute({
    sql: `SELECT r.id, r.body, r.created_at, u.name AS author_name, u.role AS author_role
          FROM feedback_replies r JOIN users u ON u.id = r.author_id
          WHERE r.feedback_id = ? ORDER BY r.created_at ASC`,
    args: [feedbackId],
  });
  return rows.rows.map((row) => {
    const record = row as SqlRow;
    return {
      id: requiredText(record, "id"),
      body: requiredText(record, "body"),
      createdAt: requiredText(record, "created_at"),
      authorName: requiredText(record, "author_name"),
      authorRole: requiredText(record, "author_role"),
    };
  });
}

function filterSql(user: SessionUser, filters: FeedbackFilters): { where: string; args: (string | number)[] } {
  const scope = feedbackScopeClause(user, "fb");
  const clauses = [scope.sql];
  const args: (string | number)[] = [...scope.args];
  if (filters.kind) {
    clauses.push("fb.kind = ?");
    args.push(filters.kind);
  }
  if (filters.status) {
    clauses.push("fb.status = ?");
    args.push(filters.status);
  }
  if (filters.facultyId) {
    clauses.push("fb.faculty_id = ?");
    args.push(filters.facultyId);
  }
  if (filters.departmentId) {
    clauses.push("fb.department_id = ?");
    args.push(filters.departmentId);
  }
  if (filters.from && /^\d{4}-\d{2}-\d{2}$/.test(filters.from)) {
    clauses.push("fb.created_at >= ?");
    args.push(karachiStartIso(filters.from));
  }
  if (filters.to && /^\d{4}-\d{2}-\d{2}$/.test(filters.to)) {
    clauses.push("fb.created_at <= ?");
    args.push(karachiEndIso(filters.to));
  }
  if (filters.q?.trim()) {
    const like = `%${filters.q.trim().replace(/[%_]/g, "")}%`;
    clauses.push(
      "(fb.tracking_number LIKE ? COLLATE NOCASE OR fb.subject LIKE ? COLLATE NOCASE OR fb.message LIKE ? COLLATE NOCASE OR fb.student_name LIKE ? COLLATE NOCASE OR fb.registration_number LIKE ? COLLATE NOCASE OR fb.student_email LIKE ? COLLATE NOCASE)",
    );
    args.push(like, like, like, like, like, like);
  }
  return { where: clauses.join(" AND "), args };
}

export async function listFeedback(
  user: SessionUser,
  filters: FeedbackFilters,
): Promise<{ items: FeedbackListItem[]; total: number; page: number; pageSize: number }> {
  if (!canViewFeedback(user)) throw new HttpError(403, "This account cannot view feedback.");
  await ensureDatabase();
  const pageSize = Math.min(100, Math.max(1, filters.pageSize ?? 20));
  const page = Math.max(1, filters.page ?? 1);
  const { where, args } = filterSql(user, filters);
  const totalRow = await getClient().execute({ sql: `SELECT COUNT(*) AS n FROM feedback fb WHERE ${where}`, args });
  const total = Number(totalRow.rows[0]?.n ?? 0);
  const rows = await getClient().execute({
    sql: `SELECT fb.id, fb.tracking_number, fb.kind, fb.status, fb.subject, fb.student_name, fb.created_at,
                 f.name AS faculty_name, d.name AS department_name,
                 (SELECT COUNT(*) FROM feedback_replies r WHERE r.feedback_id = fb.id) AS reply_count
          FROM feedback fb
          JOIN faculties f ON f.id = fb.faculty_id
          JOIN departments d ON d.id = fb.department_id
          WHERE ${where}
          ORDER BY fb.created_at DESC
          LIMIT ? OFFSET ?`,
    args: [...args, pageSize, (page - 1) * pageSize],
  });
  return {
    total,
    page,
    pageSize,
    items: rows.rows.map((row) => {
      const record = row as SqlRow;
      return {
        id: requiredText(record, "id"),
        trackingNumber: requiredText(record, "tracking_number"),
        kind: requiredText(record, "kind"),
        status: requiredText(record, "status") === "acknowledged" ? "acknowledged" : "new",
        subject: requiredText(record, "subject"),
        studentName: requiredText(record, "student_name"),
        facultyName: requiredText(record, "faculty_name"),
        departmentName: requiredText(record, "department_name"),
        createdAt: requiredText(record, "created_at"),
        replyCount: integer(record, "reply_count"),
      };
    }),
  };
}

export async function getFeedbackForUser(user: SessionUser, id: string): Promise<FeedbackDetail> {
  if (!canViewFeedback(user)) throw new HttpError(404, "Feedback not found.");
  await ensureDatabase();
  const row = await getClient().execute({
    sql: `SELECT ${SELECT_FEEDBACK}, f.name AS faculty_name, d.name AS department_name, u.name AS acknowledged_by_name
          FROM feedback fb
          JOIN faculties f ON f.id = fb.faculty_id
          JOIN departments d ON d.id = fb.department_id
          LEFT JOIN users u ON u.id = fb.acknowledged_by
          WHERE fb.id = ?`,
    args: [id],
  });
  const first = row.rows[0] as SqlRow | undefined;
  if (!first) throw new HttpError(404, "Feedback not found.");
  const record = mapFeedback(first);
  if (!canAccessFeedback(user, record)) throw new HttpError(404, "Feedback not found.");
  return {
    ...record,
    facultyName: requiredText(first, "faculty_name"),
    departmentName: requiredText(first, "department_name"),
    acknowledgedByName: text(first, "acknowledged_by_name"),
    replies: await listReplies(id),
  };
}

export async function applyFeedbackAction(
  user: SessionUser,
  id: string,
  input: { type: "acknowledge" | "reply"; message?: string },
  appUrl: string,
): Promise<void> {
  await ensureDatabase();
  const detail = await getFeedbackForUser(user, id);
  if (!canRespondToFeedback(user)) {
    throw new HttpError(403, "This account can read the feedback but cannot acknowledge or reply to it.");
  }
  const now = new Date().toISOString();
  const acknowledge = async () => {
    if (detail.status === "acknowledged") return false;
    await getClient().execute({
      sql: "UPDATE feedback SET status = 'acknowledged', acknowledged_at = ?, acknowledged_by = ?, updated_at = ? WHERE id = ?",
      args: [now, user.id, now, id],
    });
    await audit({ actorId: user.id, action: "feedback_acknowledged", entity: "feedback", entityId: id });
    return true;
  };
  if (input.type === "acknowledge") {
    if (detail.status === "acknowledged") throw new HttpError(400, "This feedback is already acknowledged.");
    await acknowledge();
    return;
  }
  if (input.type !== "reply") throw new HttpError(400, "Choose an action.");
  const message = input.message?.trim() ?? "";
  if (message.length < 3) throw new HttpError(400, "Write a short reply.");
  if (message.length > 4000) throw new HttpError(400, "That reply is too long.");
  await getClient().execute({
    sql: "INSERT INTO feedback_replies (id, feedback_id, author_id, body, created_at) VALUES (?, ?, ?, ?, ?)",
    args: [randomUUID(), id, user.id, message, now],
  });
  await getClient().execute({ sql: "UPDATE feedback SET updated_at = ? WHERE id = ?", args: [now, id] });
  await audit({ actorId: user.id, action: "feedback_replied", entity: "feedback", entityId: id });
  // A reply also counts as acknowledging the feedback.
  await acknowledge();
  const mail = feedbackReplyEmail({ trackingNumber: detail.trackingNumber, message, appUrl });
  await deliverEmail({ to: detail.studentEmail, subject: mail.subject, text: mail.text, complaintId: id });
}

export type FeedbackSummary = { total: number; newCount: number; byKind: { key: string; label: string; count: number }[] };

export async function feedbackSummary(user: SessionUser): Promise<FeedbackSummary> {
  if (!canViewFeedback(user)) return { total: 0, newCount: 0, byKind: [] };
  await ensureDatabase();
  const scope = feedbackScopeClause(user, "fb");
  const rows = await getClient().execute({
    sql: `SELECT fb.kind AS kind, fb.status AS status, COUNT(*) AS n FROM feedback fb WHERE ${scope.sql} GROUP BY fb.kind, fb.status`,
    args: scope.args,
  });
  let total = 0;
  let newCount = 0;
  const kinds = new Map<string, number>();
  for (const row of rows.rows) {
    const record = row as SqlRow;
    const n = integer(record, "n");
    total += n;
    if (requiredText(record, "status") === "new") newCount += n;
    const kind = requiredText(record, "kind");
    kinds.set(kind, (kinds.get(kind) ?? 0) + n);
  }
  return {
    total,
    newCount,
    byKind: [...kinds.entries()].map(([key, count]) => ({ key, label: feedbackKindLabel(key), count })),
  };
}
