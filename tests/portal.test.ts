import fs from "fs";
import path from "path";
import { beforeAll, describe, expect, it } from "vitest";
import { organisation, toPublicOrg } from "../src/data/organisation";
import { staffEmail, studentEmail, studentUpdateEmail, SYSTEM_GENERATED_FOOTER } from "../src/lib/email-templates";
import { smtpReplyTo } from "../src/lib/mailer";
import { clientIp } from "../src/lib/http";
import { csvCell } from "../src/lib/csv";
import { isPlaceholderEmail } from "../src/lib/ids";
import { assignmentError, canAccessComplaint, canAssignComplaint, canFileOnBehalf, canHandleComplaint, canManageDirectory, canManageUsers, canReceiveAssignment, canViewAudit, canViewComplaints, canViewVisitStats, scopeClause, type SessionUser } from "../src/lib/rbac";
import { buildRecipientList } from "../src/lib/routing";
import { addWorkingDays, computeSla, isOverdue } from "../src/lib/sla";
import { complaintSchema } from "../src/lib/validation";

const dbPath = path.join(process.cwd(), "data", "vitest.db");

const base = {
  category: "academic_teaching" as const,
  harassmentType: "" as const,
  anonymous: false,
  concernsDepartmentHead: false,
  facultyId: "foc",
  departmentId: "foc-aids",
  programme: "BS Artificial Intelligence",
  semester: "3" as const,
  subject: "Lecture materials were not provided",
  description: "The course outline promised weekly notes. None have been shared for six weeks and questions in class are dismissed.",
  desiredOutcome: "",
  incidentDate: "",
  location: "",
  respondentName: "",
  studentName: "Test Student",
  registrationNumber: "",
  studentEmail: "student@example.com",
  studentPhone: "03001234567",
  confirmTruth: true,
  confirmPrivacy: true,
  confirmNonRetaliation: true,
  companyWebsite: "",
};

beforeAll(async () => {
  const { resetClient } = await import("../src/lib/db");
  await resetClient();
  for (const suffix of ["", "-wal", "-shm"]) fs.rmSync(dbPath + suffix, { force: true });
});

describe("standards helpers", () => {
  it("skips Saturday and Sunday in Pakistan", () => {
    const friday = new Date("2026-11-13T05:00:00.000Z");
    expect(addWorkingDays(friday, 1).toISOString()).toBe("2026-11-16T05:00:00.000Z");
  });

  it("uses a 45-day clock for committee cases and 20 working days otherwise", () => {
    const start = new Date("2026-11-10T05:00:00.000Z");
    const harassment = computeSla("harassment", start);
    const standard = computeSla("academic_grading", start);
    expect(harassment.profile).toBe("harassment");
    expect(harassment.dueAt).toBe(new Date(start.getTime() + 45 * 24 * 60 * 60 * 1000).toISOString());
    expect(computeSla("discrimination", start).dueAt).toBe(harassment.dueAt);
    expect(computeSla("bullying_ragging", start).dueAt).toBe(harassment.dueAt);
    expect(standard.profile).toBe("standard");
    expect(isOverdue(standard.dueAt, "resolved", new Date("2030-01-01T00:00:00.000Z"))).toBe(false);
    expect(isOverdue(standard.dueAt, "submitted", new Date("2030-01-01T00:00:00.000Z"))).toBe(true);
  });

  it("seeds official dean office emails and keeps department emails obviously fake", () => {
    const aids = organisation.find((faculty) => faculty.id === "foc")?.departments.find((dept) => dept.id === "foc-aids");
    expect(aids?.chairpersonName).toBe("Prof. Dr. Ayesha Hakim");
    expect(aids && isPlaceholderEmail(aids.chairpersonEmail)).toBe(true);
    const official = ["faes", "ffhs", "fssh", "fvas", "fabset", "foc"] as const;
    for (const id of official) {
      const row = organisation.find((faculty) => faculty.id === id);
      expect(row?.deanEmail).toBe(`dean.${id}@mnsuam.edu.pk`);
      expect(row && isPlaceholderEmail(row.deanEmail)).toBe(false);
    }
    const admin = organisation.find((faculty) => faculty.id === "admin");
    expect(admin && isPlaceholderEmail(admin.deanEmail)).toBe(true);
  });
});

describe("complaint validation", () => {
  it("accepts a named academic complaint", () => {
    expect(complaintSchema.safeParse(base).success).toBe(true);
  });

  it("rejects an anonymous academic complaint", () => {
    const parsed = complaintSchema.safeParse({ ...base, anonymous: true });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      expect(parsed.error.issues.some((issue) => issue.path.includes("anonymous"))).toBe(true);
    }
  });

  it("rejects a missing or whitespace-only student name", () => {
    for (const studentName of ["", "  ", "\t"]) {
      const parsed = complaintSchema.safeParse({ ...base, studentName });
      expect(parsed.success).toBe(false);
      if (!parsed.success) {
        expect(parsed.error.issues.some((issue) => issue.path.includes("studentName"))).toBe(true);
      }
    }
  });

  it("rejects a missing or whitespace-only programme", () => {
    for (const programme of ["", " "]) {
      const parsed = complaintSchema.safeParse({ ...base, programme });
      expect(parsed.success).toBe(false);
      if (!parsed.success) {
        expect(parsed.error.issues.some((issue) => issue.path.includes("programme"))).toBe(true);
      }
    }
  });

  it("rejects a missing semester", () => {
    const parsed = complaintSchema.safeParse({ ...base, semester: "" });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      expect(parsed.error.issues.some((issue) => issue.path.includes("semester"))).toBe(true);
    }
  });

  it("rejects a missing or invalid email", () => {
    for (const studentEmail of ["", "  ", "not-an-email"]) {
      const parsed = complaintSchema.safeParse({ ...base, studentEmail });
      expect(parsed.success).toBe(false);
      if (!parsed.success) {
        expect(parsed.error.issues.some((issue) => issue.path.includes("studentEmail"))).toBe(true);
      }
    }
  });

  it("rejects a missing or invalid contact number", () => {
    for (const studentPhone of ["", "  ", "12345", "02001234567"]) {
      const parsed = complaintSchema.safeParse({ ...base, studentPhone });
      expect(parsed.success).toBe(false);
      if (!parsed.success) {
        expect(parsed.error.issues.some((issue) => issue.path.includes("studentPhone"))).toBe(true);
      }
    }
  });

  it("rejects an anonymous harassment complaint", () => {
    const parsed = complaintSchema.safeParse({
      ...base,
      category: "harassment",
      anonymous: true,
      harassmentType: "sexual",
      registrationNumber: "2022-AI-014",
      studentPhone: "03001234567",
    });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      expect(parsed.error.issues.some((issue) => issue.path.includes("anonymous"))).toBe(true);
    }
  });

  it("requires the full identity for harassment", () => {
    const parsed = complaintSchema.safeParse({
      ...base,
      category: "harassment",
      anonymous: false,
      harassmentType: "sexual",
      studentName: "Test Student",
      studentEmail: "student@example.com",
    });
    expect(parsed.success).toBe(false);
  });

  it("accepts a complete harassment complaint", () => {
    const parsed = complaintSchema.safeParse({
      ...base,
      category: "harassment",
      anonymous: false,
      harassmentType: "sexual",
      studentName: "Test Student",
      registrationNumber: "2022-AI-014",
      studentEmail: "student@example.com",
      studentPhone: "03001234567",
    });
    expect(parsed.success).toBe(true);
  });
});

describe("routing and access", () => {
  const chair: SessionUser = {
    id: "1",
    email: "chair@mnsuam.invalid",
    name: "Chair",
    role: "chairperson",
    facultyId: "foc",
    departmentId: "foc-aids",
    active: true,
  };
  const other: SessionUser = { ...chair, id: "2", departmentId: "foc-cs" };
  const central: SessionUser = { ...chair, id: "3", role: "staff", facultyId: null, departmentId: null };
  const focal: SessionUser = { ...chair, id: "4", role: "harassment_focal", facultyId: null, departmentId: null };

  it("limits chairpersons to their department and keeps harassment away from central staff", () => {
    const academic = { facultyId: "foc", departmentId: "foc-aids", category: "academic_teaching" };
    const harassment = { facultyId: "foc", departmentId: "foc-aids", category: "harassment" };
    expect(canAccessComplaint(chair, academic)).toBe(true);
    expect(canAccessComplaint(other, academic)).toBe(false);
    expect(canAccessComplaint(central, academic)).toBe(true);
    expect(canAccessComplaint(central, harassment)).toBe(false);
    expect(canAccessComplaint(focal, harassment)).toBe(true);
    expect(canAccessComplaint(focal, academic)).toBe(false);
    const discrimination = { facultyId: "foc", departmentId: "foc-aids", category: "discrimination" };
    expect(canAccessComplaint(central, discrimination)).toBe(false);
    expect(canAccessComplaint(focal, discrimination)).toBe(true);
    expect(canAccessComplaint(chair, discrimination)).toBe(false);
    expect(canAccessComplaint(chair, harassment)).toBe(false);
    expect(scopeClause(other).sql).toContain("department_id");
  });

  it("excludes the department chair from a file that concerns the head, unless the VC later assigns it", () => {
    const academic = { facultyId: "foc", departmentId: "foc-aids", category: "academic_teaching" };
    const flagged = { ...academic, concernsDepartmentHead: true };
    const dean: SessionUser = { ...chair, id: "dean-1", role: "dean", departmentId: null };
    const vc: SessionUser = { ...chair, id: "vc-1", role: "vice_chancellor", facultyId: null, departmentId: null };
    expect(canAccessComplaint(chair, flagged)).toBe(false);
    expect(canAccessComplaint(chair, academic)).toBe(true);
    expect(canAccessComplaint(dean, flagged)).toBe(true);
    expect(canAccessComplaint(vc, flagged)).toBe(true);
    expect(scopeClause(chair).sql).toContain("concerns_department_head");
    expect(scopeClause(dean).sql).not.toContain("concerns_department_head");
    expect(scopeClause(vc).sql).toBe("1 = 1");
  });

  it("does not copy the chairperson when the student flags a conflict, and adds the harassment route", () => {
    const recipients = buildRecipientList({
      category: "harassment",
      chairEmail: "placeholder+foc-aids-chair@mnsuam.invalid",
      deanEmail: "placeholder+foc-dean@mnsuam.invalid",
      focalEmail: "placeholder+harassment-focal@mnsuam.invalid",
      committeeEmail: "placeholder+harassment-committee@mnsuam.invalid",
      vcEmail: "placeholder+vice-chancellor@mnsuam.invalid",
      notifyChair: false,
      notifyVc: true,
    });
    expect(recipients.map((item) => item.role)).toEqual(["harassment_focal", "harassment_committee", "vice_chancellor"]);
    expect(recipients.every((item) => item.placeholder)).toBe(true);
    const bullying = buildRecipientList({
      category: "bullying_ragging",
      chairEmail: "placeholder+foc-aids-chair@mnsuam.invalid",
      deanEmail: "placeholder+foc-dean@mnsuam.invalid",
      focalEmail: "placeholder+harassment-focal@mnsuam.invalid",
      committeeEmail: "placeholder+harassment-committee@mnsuam.invalid",
      notifyChair: true,
    });
    expect(bullying.map((item) => item.role)).toEqual(["harassment_focal", "harassment_committee"]);
  });

  it("keeps the harassment narrative out of the staff email", () => {
    const narrative = "UNIQUE_HARASSMENT_NARRATIVE_TOKEN_42 and the student's own words.";
    const message = staffEmail({
      role: "dean",
      trackingNumber: "MNS-2026-ABCDEFGH",
      category: "harassment",
      subject: "Confidential report",
      description: narrative,
      departmentName: "Department of Artificial Intelligence and Data Science",
      facultyName: "Faculty of Computing",
      anonymous: false,
      concernsDepartmentHead: false,
      dueAt: "2026-12-10T05:00:00.000Z",
      appUrl: "https://complaints.example",
    });
    expect(message.text).not.toContain(narrative);
    expect(message.text).not.toContain("Test Student");
    expect(message.subject).toContain("Confidential");
    expect(message.text).toContain("Anti-Bullying and Harassment Policy");
    expect(message.text).not.toContain("Committee of Anti-Bullying and Harassment Monitoring");
    expect(message.text).not.toContain("HEC Policy");
    expect(message.text).not.toContain("2010");
    expect(message.text).toContain(SYSTEM_GENERATED_FOOTER);
  });

  it("parses SMTP_REPLY_TO as a comma-separated list", () => {
    expect(smtpReplyTo("ayesha.hakim@mnsuam.edu.pk, registrar@mnsuam.edu.pk")).toEqual([
      "ayesha.hakim@mnsuam.edu.pk",
      "registrar@mnsuam.edu.pk",
    ]);
    expect(smtpReplyTo("  ")).toEqual([]);
  });

  it("adds the system-generated footer to student emails", () => {
    const received = studentEmail({
      trackingNumber: "MNS-2026-ABCDEFGH",
      secretKey: "test-key",
      category: "academic_teaching",
      dueAt: "2026-12-10T05:00:00.000Z",
      appUrl: "https://complaints.example",
      harassment: false,
    });
    const update = studentUpdateEmail({
      trackingNumber: "MNS-2026-ABCDEFGH",
      statusLabel: "In review",
      message: "A response has been recorded.",
      appUrl: "https://complaints.example",
    });
    expect(received.text).toContain(SYSTEM_GENERATED_FOOTER);
    expect(update.text).toContain(SYSTEM_GENERATED_FOOTER);
  });

  it("escapes CSV cells", () => {
    expect(csvCell('She said "no", then left')).toBe('"She said ""no"", then left"');
    expect(csvCell("=CMD()")).toBe("'=CMD()");
    expect(csvCell("+1+1")).toBe("'+1+1");
    expect(csvCell("-1+2")).toBe("'-1+2");
    expect(csvCell("@SUM(A1)")).toBe("'@SUM(A1)");
    expect(csvCell("plain")).toBe("plain");
  });
});

describe("roles and assignments", () => {
  const admin: SessionUser = {
    id: "admin-1",
    email: "ayesha.hakim@mnsuam.edu.pk",
    name: "Admin",
    role: "admin",
    facultyId: null,
    departmentId: null,
    active: true,
  };
  const vc: SessionUser = { ...admin, id: "vc-1", email: "vc@mnsuam.edu.pk", name: "Vice Chancellor", role: "vice_chancellor" };
  const academic = { facultyId: "foc", departmentId: "foc-aids", category: "academic_teaching" };

  it("keeps administrators out of complaint files and gives them accounts and contacts", () => {
    expect(canAccessComplaint(admin, academic)).toBe(false);
    expect(canViewComplaints(admin)).toBe(false);
    expect(canHandleComplaint(admin)).toBe(false);
    expect(canAssignComplaint(admin)).toBe(false);
    expect(canReceiveAssignment("admin")).toBe(false);
    expect(canManageDirectory(admin)).toBe(true);
    expect(canManageUsers(admin)).toBe(true);
    expect(canViewAudit(admin)).toBe(true);
    expect(scopeClause(admin).sql).toBe("0 = 1");
    expect(assignmentError("admin", null, null)).toBeNull();
    expect(assignmentError("admin", "foc", null)).not.toBeNull();
  });

  it("lets an administrator with a department act as HoD of that unit only", () => {
    const adminHod: SessionUser = { ...admin, facultyId: "foc", departmentId: "foc-aids" };
    const otherDept = { facultyId: "foc", departmentId: "foc-it", category: "academic_teaching" };
    const harassment = { ...academic, category: "harassment" };
    const flagged = { ...academic, concernsDepartmentHead: true };
    expect(assignmentError("admin", "foc", "foc-aids")).toBeNull();
    expect(canManageDirectory(adminHod)).toBe(true);
    expect(canManageUsers(adminHod)).toBe(true);
    expect(canViewAudit(adminHod)).toBe(true);
    expect(canViewComplaints(adminHod)).toBe(true);
    expect(canHandleComplaint(adminHod)).toBe(true);
    expect(canAssignComplaint(adminHod)).toBe(false);
    expect(canReceiveAssignment("admin", "foc-aids")).toBe(true);
    expect(canAccessComplaint(adminHod, academic)).toBe(true);
    expect(canAccessComplaint(adminHod, otherDept)).toBe(false);
    expect(canAccessComplaint(adminHod, harassment)).toBe(false);
    expect(canAccessComplaint(adminHod, flagged)).toBe(false);
    expect(scopeClause(adminHod).sql).toContain("department_id");
    expect(scopeClause(adminHod).sql).toContain("concerns_department_head");
    expect(scopeClause(adminHod).sql).toContain("complaint_assignments");
    expect(scopeClause(adminHod).args).toEqual(["foc-aids", "admin-1"]);
    // A plain administrator still has no complaint scope.
    expect(canAccessComplaint(admin, academic)).toBe(false);
    expect(canViewComplaints(admin)).toBe(false);
  });

  it("lets the Vice Chancellor read every complaint and assign, but not manage accounts", () => {
    expect(canAccessComplaint(vc, academic)).toBe(true);
    expect(canViewComplaints(vc)).toBe(true);
    expect(canHandleComplaint(vc)).toBe(false);
    expect(canAssignComplaint(vc)).toBe(true);
    expect(canManageDirectory(vc)).toBe(false);
    expect(canManageUsers(vc)).toBe(false);
    expect(canViewAudit(vc)).toBe(false);
    expect(scopeClause(vc).sql).toBe("1 = 1");
  });
});

describe("complaint flow", () => {
  it("stores a named complaint, rejects anonymous or unnamed submissions, and enforces access", async () => {
    const { submitComplaint, trackComplaint, getComplaintForUser } = await import("../src/lib/complaints");
    const { insertUser } = await import("../src/lib/auth");
    const { getClient } = await import("../src/lib/db");
    const { HttpError } = await import("../src/lib/http");

    const created = await submitComplaint(base, [], { ip: "127.0.0.1", appUrl: "http://localhost:3000" });
    expect(created.trackingNumber).toMatch(/^MNS-\d{4}-[A-Z2-9]{8}$/);
    const view = await trackComplaint(created.trackingNumber, created.secretKey, "127.0.0.1");
    expect(view.status).toBe("submitted");
    expect(view.studentName).toBe("Test Student");
    expect(view.anonymous).toBe(false);
    const stored = await getClient().execute({
      sql: "SELECT is_anonymous, student_name FROM complaints WHERE tracking_number = ?",
      args: [created.trackingNumber],
    });
    expect(Number(stored.rows[0]?.is_anonymous)).toBe(0);
    expect(String(stored.rows[0]?.student_name)).toBe("Test Student");
    await expect(trackComplaint(created.trackingNumber, "WRONG-KEY1-XXXX", "10.0.0.8")).rejects.toBeInstanceOf(HttpError);

    await expect(
      submitComplaint({ ...base, studentName: "   " }, [], { ip: "127.0.0.11", appUrl: "http://localhost:3000" }),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      submitComplaint({ ...base, anonymous: true }, [], { ip: "127.0.0.12", appUrl: "http://localhost:3000" }),
    ).rejects.toMatchObject({ status: 400 });

    await expect(
      submitComplaint(
        {
          ...base,
          category: "harassment",
          anonymous: true,
          harassmentType: "sexual",
          subject: "A harassment report that must not be anonymous",
          description: "This narrative must be rejected because the complainant tried to hide their identity.",
        },
        [],
        { ip: "127.0.0.2", appUrl: "http://localhost:3000" },
      ),
    ).rejects.toMatchObject({ status: 400 });

    const named = await submitComplaint(
      {
        ...base,
        category: "harassment",
        anonymous: false,
        harassmentType: "other",
        concernsDepartmentHead: true,
        studentName: "Test Student",
        registrationNumber: "2022-AI-014",
        studentEmail: "student@example.com",
        studentPhone: "0300-1234567",
        subject: "Harassment by a staff member",
        description: "UNIQUE_HARASSMENT_NARRATIVE_TOKEN_42 was included so the staff email can be checked.",
      },
      [{ filename: "notes.txt", bytes: new Uint8Array(Buffer.from("not a real pdf")) }],
      { ip: "127.0.0.3", appUrl: "http://localhost:3000" },
    ).catch((error: unknown) => error);
    expect(named).toBeInstanceOf(HttpError);

    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x00]);
    const harassment = await submitComplaint(
      {
        ...base,
        category: "harassment",
        anonymous: false,
        harassmentType: "sexual",
        concernsDepartmentHead: true,
        studentName: "Test Student",
        registrationNumber: "2022-AI-014",
        studentEmail: "student@example.com",
        studentPhone: "+92 300 1234567",
        subject: "Harassment by a staff member",
        description: "UNIQUE_HARASSMENT_NARRATIVE_TOKEN_42 was included so the staff email can be checked.",
      },
      [{ filename: "evidence.png", bytes: png }],
      { ip: "127.0.0.4", appUrl: "http://localhost:3000" },
    );
    const row = await getClient().execute({
      sql: "SELECT id, is_anonymous FROM complaints WHERE tracking_number = ?",
      args: [harassment.trackingNumber],
    });
    const complaintId = String(row.rows[0]?.id);
    expect(Number(row.rows[0]?.is_anonymous)).toBe(0);
    const mail = await getClient().execute({
      sql: "SELECT to_address, body FROM mail_log WHERE complaint_id = ?",
      args: [complaintId],
    });
    const addresses = mail.rows.map((item) => String(item.to_address));
    expect(addresses.some((address) => address.includes("aids-chair"))).toBe(false);
    expect(addresses.some((address) => address === "somiya.ambreen@mnsuam.edu.pk")).toBe(true);
    expect(mail.rows.some((item) => String(item.body).includes("UNIQUE_HARASSMENT_NARRATIVE_TOKEN_42"))).toBe(false);

    const aidsChair = await insertUser({
      email: "chair.aids@mnsuam.invalid",
      name: "AI Chair",
      password: "ChangeMe_Now_12",
      role: "chairperson",
      facultyId: "foc",
      departmentId: "foc-aids",
    });
    const csChair = await insertUser({
      email: "chair.cs@mnsuam.invalid",
      name: "CS Chair",
      password: "ChangeMe_Now_12",
      role: "chairperson",
      facultyId: "foc",
      departmentId: "foc-cs",
    });
    const academicId = String(
      (
        await getClient().execute({
          sql: "SELECT id FROM complaints WHERE tracking_number = ?",
          args: [created.trackingNumber],
        })
      ).rows[0]?.id,
    );
    await expect(getComplaintForUser(csChair, academicId)).rejects.toMatchObject({ status: 404 });
    const visible = await getComplaintForUser(aidsChair, academicId);
    expect(visible.trackingNumber).toBe(created.trackingNumber);
    expect(visible.notes).toEqual([]);

    const vc = await insertUser({
      email: "vc.test@mnsuam.invalid",
      name: "Vice Chancellor",
      password: "ChangeMe_Now_12",
      role: "vice_chancellor",
      facultyId: null,
      departmentId: null,
    });
    const admin = await insertUser({
      email: "admin.test@mnsuam.invalid",
      name: "System Admin",
      password: "ChangeMe_Now_12",
      role: "admin",
      facultyId: null,
      departmentId: null,
    });
    await expect(getComplaintForUser(admin, academicId)).rejects.toMatchObject({ status: 404 });
    const { applyComplaintAction } = await import("../src/lib/complaints");
    await expect(applyComplaintAction(vc, academicId, { type: "status", status: "acknowledged" }, "http://localhost:3000")).rejects.toMatchObject({
      status: 403,
    });
    await applyComplaintAction(vc, academicId, { type: "note", note: "Test internal note" }, "http://localhost:3000");
    const noted = await getComplaintForUser(vc, academicId);
    expect(noted.notes).toHaveLength(1);
    expect(noted.notes[0]).toMatchObject({
      body: "Test internal note",
      authorName: "Vice Chancellor",
      authorRole: "vice_chancellor",
    });
    const tracked = await trackComplaint(created.trackingNumber, created.secretKey, "127.0.0.1");
    expect(tracked).not.toHaveProperty("notes");
    expect(JSON.stringify(tracked)).not.toContain("Test internal note");
    await expect(applyComplaintAction(admin, academicId, { type: "note", note: "Admin should not see this file" }, "http://localhost:3000")).rejects.toMatchObject({
      status: 404,
    });
    await applyComplaintAction(vc, academicId, { type: "assign", assigneeId: csChair.id }, "http://localhost:3000");
    const assigned = await getComplaintForUser(csChair, academicId);
    expect(assigned.trackingNumber).toBe(created.trackingNumber);
    expect(assigned.assignees.some((item) => item.id === csChair.id)).toBe(true);
  });
});

describe("public organisation and portal visits", () => {
  it("lists faculties and departments from the bundled seed without contact emails", () => {
    const org = toPublicOrg();
    expect(org.faculties.map((faculty) => faculty.id)).toEqual(organisation.map((faculty) => faculty.id));
    expect(org.faculties.every((faculty) => faculty.departments.length > 0)).toBe(true);
    const aids = org.faculties.find((faculty) => faculty.id === "foc")?.departments.find((dept) => dept.id === "foc-aids");
    expect(aids?.name).toBe("Department of Artificial Intelligence and Data Science");
    expect(aids && "chairpersonEmail" in aids).toBe(false);
  });

  it("lets the vice chancellor and a system administrator see visit counts, but not a chairperson", () => {
    const base = { id: "1", email: "staff@example.com", name: "Staff", facultyId: null, departmentId: null, active: true };
    expect(canViewVisitStats({ ...base, role: "vice_chancellor" })).toBe(true);
    expect(canViewVisitStats({ ...base, role: "admin" })).toBe(true);
    expect(canViewVisitStats({ ...base, role: "chairperson", facultyId: "foc", departmentId: "foc-aids" })).toBe(false);
    expect(canViewVisitStats({ ...base, role: "admin", active: false })).toBe(false);
  });

  it("records visits by Karachi day, rejects unknown paths, and stores no personal fields", async () => {
    const { ensureDatabase, getClient, resetClient } = await import("../src/lib/db");
    const { karachiDay, recordVisit, visitStats } = await import("../src/lib/visits");
    const { HttpError } = await import("../src/lib/http");
    await ensureDatabase();
    const before = await visitStats();
    await recordVisit("/");
    await recordVisit("/submit");
    const after = await visitStats();
    expect(after.total).toBe(before.total + 2);
    expect(after.today).toBe(before.today + 2);
    await expect(recordVisit("/login")).rejects.toBeInstanceOf(HttpError);
    const info = await getClient().execute("PRAGMA table_info(page_visit_counts)");
    const columns = info.rows.map((row) => String(row.name));
    expect(columns).toEqual(expect.arrayContaining(["day", "path", "count"]));
    expect(columns.some((name) => /ip|email|name|user|address/i.test(name))).toBe(false);
    expect(karachiDay(new Date("2026-11-11T20:00:00.000Z"))).toBe("2026-11-12");
    await resetClient();
    await ensureDatabase();
    const migrations = await getClient().execute("SELECT id FROM schema_migrations ORDER BY id");
    expect(migrations.rows.map((row) => String(row.id))).toEqual(["001_init", "002_page_visits", "003_filed_by_user", "004_council_name_consent", "005_feedback", "006_admin_hod_scope"]);
  });
});

describe("student council", () => {
  const council: SessionUser = {
    id: "council-1",
    email: "student.council@mnsuam.edu.pk",
    name: "Student Council",
    role: "student_council",
    facultyId: null,
    departmentId: null,
    active: true,
  };
  const academic = { facultyId: "foc", departmentId: "foc-aids", category: "academic_teaching" };
  const harassment = { ...academic, category: "harassment" };

  it("sees every non-harassment complaint with full details but cannot act on it", () => {
    expect(canAccessComplaint(council, academic)).toBe(true);
    expect(canAccessComplaint(council, { ...academic, facultyId: "fvas", departmentId: "fvas-poultry" })).toBe(true);
    expect(canAccessComplaint(council, harassment)).toBe(false);
    expect(canAccessComplaint(council, { ...academic, category: "bullying_ragging" })).toBe(false);
    expect(canViewComplaints(council)).toBe(true);
    expect(canHandleComplaint(council)).toBe(false);
    expect(canAssignComplaint(council)).toBe(false);
    expect(canManageDirectory(council)).toBe(false);
    expect(canManageUsers(council)).toBe(false);
    expect(canViewAudit(council)).toBe(false);
    expect(canViewVisitStats(council)).toBe(false);
    expect(canFileOnBehalf(council)).toBe(true);
    expect(canFileOnBehalf({ ...council, active: false })).toBe(false);
    expect(canReceiveAssignment("student_council")).toBe(false);
    expect(scopeClause(council).sql).toContain("NOT IN ('harassment', 'discrimination', 'bullying_ragging')");
    expect(assignmentError("student_council", null, null)).toBeNull();
    expect(assignmentError("student_council", "foc", null)).not.toBeNull();
  });

  it("files for students, lists only its own non-confidential complaints, and hides harassment keys", async () => {
    const { submitComplaint, listFiledByUser, listComplaints, getComplaintForUser } = await import("../src/lib/complaints");
    const { insertUser } = await import("../src/lib/auth");
    const { getClient } = await import("../src/lib/db");
    const user = await insertUser({
      email: "student.council@mnsuam.edu.pk",
      name: "Student Council",
      password: "Council_Test_2026",
      role: "student_council",
      facultyId: null,
      departmentId: null,
    });
    const me: SessionUser = { ...council, id: user.id };
    const other: SessionUser = { ...me, id: "someone-else" };

    const filed = await submitComplaint(
      { ...base, subject: "Council filed academic complaint" },
      [],
      { ip: "127.0.0.40", appUrl: "http://localhost:3000", filedBy: me },
    );
    expect(filed.filedOnBehalf).toBe(true);
    expect(filed.secretKey).not.toBe("");

    const confidential = await submitComplaint(
      {
        ...base,
        category: "harassment",
        harassmentType: "other",
        registrationNumber: "2022-AI-015",
        subject: "Council filed harassment complaint",
        description: "COUNCIL_CONFIDENTIAL_TOKEN must never be listed for the Student Council account.",
      },
      [],
      { ip: "127.0.0.41", appUrl: "http://localhost:3000", filedBy: me },
    );
    expect(confidential.secretKey).toBe("");

    const publicFiled = await submitComplaint({ ...base, subject: "Filed by a student directly" }, [], {
      ip: "127.0.0.42",
      appUrl: "http://localhost:3000",
    });
    expect(publicFiled.filedOnBehalf).toBe(false);

    const mine = await listFiledByUser(me);
    const numbers = mine.map((item) => item.trackingNumber);
    expect(numbers).toContain(filed.trackingNumber);
    expect(numbers).not.toContain(confidential.trackingNumber);
    expect(numbers).not.toContain(publicFiled.trackingNumber);
    expect(mine.find((item) => item.trackingNumber === filed.trackingNumber)?.studentName).toBe("Test Student");
    expect(await listFiledByUser(other)).toHaveLength(0);

    // Full complaint list: every non-harassment complaint, including ones the Council did not file.
    const listed = await listComplaints(me, { pageSize: 100 });
    const listedNumbers = listed.items.map((item) => item.trackingNumber);
    expect(listedNumbers).toContain(filed.trackingNumber);
    expect(listedNumbers).toContain(publicFiled.trackingNumber);
    expect(listedNumbers).not.toContain(confidential.trackingNumber);
    expect(listed.items.every((item) => !["harassment", "discrimination", "bullying_ragging"].includes(item.category))).toBe(true);
    const idOf = async (tracking: string) =>
      String((await getClient().execute({ sql: "SELECT id FROM complaints WHERE tracking_number = ?", args: [tracking] })).rows[0]?.id);
    const detail = await getComplaintForUser(me, await idOf(publicFiled.trackingNumber));
    expect(detail.studentName).toBe("Test Student");
    expect(detail.studentEmail).toBe("student@example.com");
    await expect(getComplaintForUser(me, await idOf(confidential.trackingNumber))).rejects.toMatchObject({ status: 404 });

    const { applyComplaintAction } = await import("../src/lib/complaints");
    await applyComplaintAction(me, detail.id, { type: "note", note: "Council followed up with the student." }, "http://localhost:3000");
    await expect(
      applyComplaintAction(me, detail.id, { type: "status", status: "in_progress", message: "x" }, "http://localhost:3000"),
    ).rejects.toMatchObject({ status: 403 });

    // A non-council session cannot tag a complaint as filed by itself.
    const staffLike: SessionUser = { ...me, role: "staff" };
    const notCouncil = await submitComplaint({ ...base, subject: "Staff session submitting" }, [], {
      ip: "127.0.0.43",
      appUrl: "http://localhost:3000",
      filedBy: staffLike,
    });
    expect(notCouncil.filedOnBehalf).toBe(false);
  });
});

describe("contact sync", () => {
  it("fills placeholder chairs and settings but never overwrites an edited address", async () => {
    const { ensureDatabase, getClient, syncContacts } = await import("../src/lib/db");
    await ensureDatabase();
    const db = getClient();
    const chair = await db.execute("SELECT chairperson_email, email_is_placeholder FROM departments WHERE id = 'faes-soil'");
    expect(String(chair.rows[0]?.chairperson_email)).toBe("tanveer.ulhaq@mnsuam.edu.pk");
    expect(Number(chair.rows[0]?.email_is_placeholder)).toBe(0);
    const left = await db.execute("SELECT email_is_placeholder FROM departments WHERE id = 'faes-forestry'");
    expect(Number(left.rows[0]?.email_is_placeholder)).toBe(1);
    const vc = await db.execute("SELECT value FROM settings WHERE key = 'vc_notification_email'");
    expect(String(vc.rows[0]?.value)).toBe("vc@mnsuam.edu.pk");

    await db.execute("UPDATE departments SET chairperson_email = 'edited@mnsuam.edu.pk' WHERE id = 'faes-soil'");
    await db.execute("UPDATE settings SET value = 'focal.edited@mnsuam.edu.pk' WHERE key = 'harassment_focal_email'");
    await syncContacts();
    const after = await db.execute("SELECT chairperson_email FROM departments WHERE id = 'faes-soil'");
    expect(String(after.rows[0]?.chairperson_email)).toBe("edited@mnsuam.edu.pk");
    const focal = await db.execute("SELECT value FROM settings WHERE key = 'harassment_focal_email'");
    expect(String(focal.rows[0]?.value)).toBe("focal.edited@mnsuam.edu.pk");
  });
});

describe("dean office mailbox copy", () => {
  it("copies the official dean mailbox whenever the dean is notified", async () => {
    const { deanOfficeMailbox } = await import("../src/data/contacts");
    const list = buildRecipientList({
      category: "academic_teaching",
      chairEmail: "chair@mnsuam.edu.pk",
      deanEmail: "shafqat.saeed@mnsuam.edu.pk",
      deanOfficeEmail: deanOfficeMailbox("faes"),
      notifyChair: true,
    });
    expect(list.map((item) => item.email)).toEqual([
      "chair@mnsuam.edu.pk",
      "shafqat.saeed@mnsuam.edu.pk",
      "dean.faes@mnsuam.edu.pk",
    ]);
    expect(deanOfficeMailbox("foc")).toBeNull();
    const noDean = buildRecipientList({
      category: "academic_teaching",
      deanEmail: "shafqat.saeed@mnsuam.edu.pk",
      deanOfficeEmail: "dean.faes@mnsuam.edu.pk",
      notifyDean: false,
    });
    expect(noDean).toHaveLength(0);
  });

  it("moves deans from the office mailbox to their own address", async () => {
    const { ensureDatabase, getClient } = await import("../src/lib/db");
    await ensureDatabase();
    const row = await getClient().execute("SELECT dean_email FROM faculties WHERE id = 'faes'");
    expect(String(row.rows[0]?.dean_email)).toBe("hammad.nadeem@mnsuam.edu.pk");
    const cs = await getClient().execute("SELECT chairperson_email FROM departments WHERE id = 'foc-cs'");
    expect(String(cs.rows[0]?.chairperson_email)).toBe("salman.qadri@mnsuam.edu.pk");
  });
});

describe("offices and fallbacks", () => {
  it("falls back to the dean when a department head is not known", () => {
    const list = buildRecipientList({
      category: "academic_teaching",
      chairEmail: "placeholder+faes-forestry-chair@mnsuam.invalid",
      deanEmail: "shafqat.saeed@mnsuam.edu.pk",
      notifyChair: true,
      notifyDean: false,
    });
    expect(list.filter((item) => !item.placeholder).map((item) => item.email)).toEqual(["shafqat.saeed@mnsuam.edu.pk"]);
  });

  it("adds office departments and routes them to published office mailboxes with the Registrar as fallback", async () => {
    const { ensureDatabase, getClient } = await import("../src/lib/db");
    await ensureDatabase();
    const db = getClient();
    const rows = await db.execute(
      "SELECT id, name, chairperson_email FROM departments WHERE id IN ('admin-exams', 'admin-hostel', 'admin-admissions', 'faes-climate', 'admin-access', 'admin-finaid', 'admin-sports', 'admin-its', 'admin-prp', 'admin-oric', 'foc-it')",
    );
    const map = Object.fromEntries(rows.rows.map((row) => [String(row.id), String(row.chairperson_email)]));
    const names = Object.fromEntries(rows.rows.map((row) => [String(row.id), String(row.name)]));
    expect(map["admin-exams"]).toBe("controller.exams@mnsuam.edu.pk");
    expect(map["admin-hostel"]).toMatch(/\.invalid$/);
    expect(map["admin-admissions"]).toBe("registrar@mnsuam.edu.pk");
    expect(map["faes-climate"]).toBe("muqarrab.ali@mnsuam.edu.pk");
    expect(map["admin-access"]).toMatch(/\.invalid$/);
    expect(map["admin-finaid"]).toBe("dfa@mnsuam.edu.pk");
    expect(map["admin-sports"]).toBe("director.sports@mnsuam.edu.pk");
    expect(map["admin-its"]).toBe("abdul.razzaq@mnsuam.edu.pk");
    expect(map["admin-prp"]).toBe("pro@mnsuam.edu.pk");
    const admin = await db.execute("SELECT dean_email FROM faculties WHERE id = 'admin'");
    expect(String(admin.rows[0]?.dean_email)).toBe("registrar@mnsuam.edu.pk");
  });
});

describe("committee address", () => {
  it("sets the harassment committee address to Ms. Somiya Ambreen", async () => {
    const { ensureDatabase, getClient } = await import("../src/lib/db");
    await ensureDatabase();
    const row = await getClient().execute("SELECT value FROM settings WHERE key = 'harassment_committee_email'");
    expect(String(row.rows[0]?.value)).toBe("somiya.ambreen@mnsuam.edu.pk");
  });
});

describe("student tracking history", () => {
  it("hides assignment events and officer names from the student tracking view", async () => {
    const { submitComplaint, trackComplaint, getComplaintForUser, applyComplaintAction } = await import("../src/lib/complaints");
    const { insertUser } = await import("../src/lib/auth");

    const created = await submitComplaint(
      { ...base, subject: "Student tracking should hide assignment details" },
      [],
      { ip: "203.0.113.10", appUrl: "http://localhost:3000" },
    );
    const vc = await insertUser({
      email: "vc.trackhide@mnsuam.invalid",
      name: "VC Track Hide",
      password: "ChangeMe_Now_12",
      role: "vice_chancellor",
      facultyId: null,
      departmentId: null,
    });
    const otherChair = await insertUser({
      email: "chair.trackhide@mnsuam.invalid",
      name: "Assigned Officer Name",
      password: "ChangeMe_Now_12",
      role: "chairperson",
      facultyId: "foc",
      departmentId: "foc-cs",
    });
    const row = await (await import("../src/lib/db")).getClient().execute({
      sql: "SELECT id FROM complaints WHERE tracking_number = ?",
      args: [created.trackingNumber],
    });
    const complaintId = String(row.rows[0]?.id);
    await applyComplaintAction(vc, complaintId, { type: "assign", assigneeId: otherChair.id }, "http://localhost:3000");

    const staffView = await getComplaintForUser(vc, complaintId);
    expect(staffView.events.some((event) => event.eventType === "assigned")).toBe(true);
    expect(staffView.events.some((event) => event.actorName === "VC Track Hide")).toBe(true);
    expect(staffView.events.some((event) => (event.publicMessage || "").includes("Assigned Officer Name"))).toBe(true);

    const view = await trackComplaint(created.trackingNumber, created.secretKey, "203.0.113.11");
    expect(view.events.some((event) => event.eventType === "assigned")).toBe(false);
    expect(view.events.every((event) => event.actorName === null)).toBe(true);
    expect(JSON.stringify(view)).not.toContain("Assigned Officer Name");
    expect(JSON.stringify(view)).not.toContain("VC Track Hide");
    expect(JSON.stringify(view)).not.toMatch(/assigned to/i);
  });
});

describe("concerns the department head — staff access", () => {
  it("keeps the file off the chair's list, detail, CSV and attachments until the VC assigns it", async () => {
    const { submitComplaint, listComplaints, getComplaintForUser, exportComplaints, readAttachment, applyComplaintAction } = await import("../src/lib/complaints");
    const { insertUser } = await import("../src/lib/auth");

    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x00]);
    const created = await submitComplaint(
      { ...base, concernsDepartmentHead: true, subject: "This file concerns the head of department" },
      [{ filename: "evidence.png", bytes: png }],
      { ip: "203.0.113.20", appUrl: "http://localhost:3000" },
    );
    const chair = await insertUser({
      email: "chair.conflict@mnsuam.invalid",
      name: "Conflicted Chair",
      password: "ChangeMe_Now_12",
      role: "chairperson",
      facultyId: "foc",
      departmentId: "foc-aids",
    });
    const dean = await insertUser({
      email: "dean.conflict@mnsuam.invalid",
      name: "Faculty Dean",
      password: "ChangeMe_Now_12",
      role: "dean",
      facultyId: "foc",
      departmentId: null,
    });
    const vc = await insertUser({
      email: "vc.conflict@mnsuam.invalid",
      name: "VC Conflict",
      password: "ChangeMe_Now_12",
      role: "vice_chancellor",
      facultyId: null,
      departmentId: null,
    });
    const db = (await import("../src/lib/db")).getClient();
    const row = await db.execute({
      sql: "SELECT id FROM complaints WHERE tracking_number = ?",
      args: [created.trackingNumber],
    });
    const complaintId = String(row.rows[0]?.id);
    const attachment = await db.execute({
      sql: "SELECT id FROM attachments WHERE complaint_id = ?",
      args: [complaintId],
    });
    const attachmentId = String(attachment.rows[0]?.id);

    await expect(getComplaintForUser(chair, complaintId)).rejects.toMatchObject({ status: 404 });
    await expect(readAttachment(chair, attachmentId)).rejects.toMatchObject({ status: 404 });
    const chairList = await listComplaints(chair, { q: created.trackingNumber });
    expect(chairList.items.some((item) => item.trackingNumber === created.trackingNumber)).toBe(false);
    const chairCsv = await exportComplaints(chair, { q: created.trackingNumber });
    expect(chairCsv).not.toContain(created.trackingNumber);

    const deanView = await getComplaintForUser(dean, complaintId);
    expect(deanView.trackingNumber).toBe(created.trackingNumber);
    const vcView = await getComplaintForUser(vc, complaintId);
    expect(vcView.trackingNumber).toBe(created.trackingNumber);

    await applyComplaintAction(vc, complaintId, { type: "assign", assigneeId: chair.id }, "http://localhost:3000");
    const assigned = await getComplaintForUser(chair, complaintId);
    expect(assigned.trackingNumber).toBe(created.trackingNumber);
    const file = await readAttachment(chair, attachmentId);
    expect(file.filename).toBe("evidence.png");
    const assignedList = await listComplaints(chair, { q: created.trackingNumber });
    expect(assignedList.items.some((item) => item.trackingNumber === created.trackingNumber)).toBe(true);
  });
});

describe("login rate limit and client IP", () => {
  it("trusts X-Real-IP, then the last X-Forwarded-For hop", () => {
    const withReal = new Request("http://localhost/api/auth/login", {
      headers: { "x-forwarded-for": "8.8.8.8, 203.0.113.50", "x-real-ip": "203.0.113.40" },
    });
    expect(clientIp(withReal)).toBe("203.0.113.40");
    const forwardedOnly = new Request("http://localhost/api/auth/login", {
      headers: { "x-forwarded-for": "8.8.8.8, 203.0.113.51" },
    });
    expect(clientIp(forwardedOnly)).toBe("203.0.113.51");
    const bare = new Request("http://localhost/api/auth/login");
    expect(clientIp(bare)).toBe("0.0.0.0");
  });

  it("does not lock a correct password after failed guesses from other addresses, and keeps a generic error", async () => {
    const { insertUser } = await import("../src/lib/auth");
    const { POST } = await import("../src/app/api/auth/login/route");
    await insertUser({
      email: "login.limit@mnsuam.invalid",
      name: "Login Limit User",
      password: "ChangeMe_Now_12",
      role: "staff",
      facultyId: "foc",
      departmentId: "foc-aids",
    });

    async function login(ip: string, password: string) {
      const req = new Request("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json", "x-real-ip": ip, host: "localhost:3000" },
        body: JSON.stringify({ email: "login.limit@mnsuam.invalid", password }),
      });
      return POST(req);
    }

    for (let i = 0; i < 11; i += 1) {
      const failed = await login(`198.51.100.${i + 1}`, "WrongPassword_99");
      const body = await failed.json();
      expect(failed.status === 401 || failed.status === 429).toBe(true);
      if (failed.status === 401) {
        expect(body.error).toBe("The email or password is not correct.");
      }
    }

    const ok = await login("203.0.113.60", "ChangeMe_Now_12");
    expect(ok.status).toBe(200);
    const wrong = await login("203.0.113.61", "WrongPassword_99");
    expect(wrong.status).toBe(401);
    expect(await wrong.json()).toEqual({ error: "The email or password is not correct." });
  });
});

describe("sessions, health, staff email spacing and withdrawal mail", () => {
  it("deletes the user's sessions on password change and on an admin reset", async () => {
    const { insertUser, createSession, userFromToken, changeOwnPassword, updateUser } = await import("../src/lib/auth");
    const user = await insertUser({
      email: "session.reset@mnsuam.invalid",
      name: "Session Reset User",
      password: "ChangeMe_Now_12",
      role: "staff",
      facultyId: "foc",
      departmentId: "foc-aids",
    });
    const token = await createSession(user.id);
    expect(await userFromToken(token)).not.toBeNull();
    await changeOwnPassword(user, "ChangeMe_Now_12", "ChangeMe_Now_13");
    expect(await userFromToken(token)).toBeNull();

    const again = await insertUser({
      email: "session.adminreset@mnsuam.invalid",
      name: "Admin Reset User",
      password: "ChangeMe_Now_12",
      role: "staff",
      facultyId: "foc",
      departmentId: "foc-aids",
    });
    const admin = await insertUser({
      email: "session.admin@mnsuam.invalid",
      name: "Admin Session",
      password: "ChangeMe_Now_12",
      role: "admin",
      facultyId: null,
      departmentId: null,
    });
    const adminToken = await createSession(again.id);
    expect(await userFromToken(adminToken)).not.toBeNull();
    await updateUser(admin, again.id, { password: "ChangeMe_Now_14" });
    expect(await userFromToken(adminToken)).toBeNull();
  });

  it("returns only ok from /api/health", async () => {
    const { GET } = await import("../src/app/api/health/route");
    const res = await GET();
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body).toEqual({ ok: true });
    expect(body).not.toHaveProperty("mail");
  });

  it("keeps blank lines in staff email bodies", () => {
    const message = staffEmail({
      role: "dean",
      trackingNumber: "MNS-2026-ABCDEFGH",
      category: "academic_teaching",
      subject: "Lecture materials were not provided",
      description: "The notes have not been shared.",
      departmentName: "Department of Artificial Intelligence and Data Science",
      facultyName: "Faculty of Computing",
      anonymous: false,
      concernsDepartmentHead: false,
      dueAt: "2026-12-10T05:00:00.000Z",
      appUrl: "https://complaints.example",
    });
    expect(message.text).toMatch(/\n\nSummary:\n/);
    expect(message.text).toContain(SYSTEM_GENERATED_FOOTER);
  });

  it("sends a withdrawal confirmation to the student with the system footer", async () => {
    const { submitComplaint, withdrawComplaint } = await import("../src/lib/complaints");
    const { getClient } = await import("../src/lib/db");
    const created = await submitComplaint(
      { ...base, subject: "Student asks to withdraw this complaint", studentEmail: "withdraw.student@example.com" },
      [],
      { ip: "203.0.113.70", appUrl: "http://localhost:3000" },
    );
    const result = await withdrawComplaint(created.trackingNumber, created.secretKey, "203.0.113.71", "http://localhost:3000");
    expect(result.status).toBe("withdrawn");
    const row = await getClient().execute({
      sql: "SELECT id FROM complaints WHERE tracking_number = ?",
      args: [created.trackingNumber],
    });
    const mail = await getClient().execute({
      sql: "SELECT to_address, subject, body FROM mail_log WHERE complaint_id = ? AND to_address = ?",
      args: [String(row.rows[0]?.id), "withdraw.student@example.com"],
    });
    expect(mail.rows.length).toBeGreaterThan(0);
    const confirmation = mail.rows.find((item) => String(item.subject) === `Update on complaint ${created.trackingNumber}`);
    expect(confirmation).toBeTruthy();
    expect(String(confirmation?.subject)).toBe(`Update on complaint ${created.trackingNumber}`);
    expect(String(confirmation?.body)).toContain("You withdrew this complaint");
    expect(String(confirmation?.body)).toContain(SYSTEM_GENERATED_FOOTER);
    expect(String(confirmation?.body)).toContain("http://localhost:3000/track");
  });
});


describe("administrator with HoD scope", () => {
  it("sees and resolves AI&DS complaints, not other departments or harassment, and can open a VC assignment", async () => {
    const { submitComplaint, getComplaintForUser, listComplaints, applyComplaintAction, assignComplaint } = await import("../src/lib/complaints");
    const { insertUser } = await import("../src/lib/auth");
    const { getClient } = await import("../src/lib/db");

    const adminHod = await insertUser({
      email: "admin.hod.test@mnsuam.invalid",
      name: "Admin and HoD",
      password: "ChangeMe_Now_12",
      role: "admin",
      facultyId: "foc",
      departmentId: "foc-aids",
    });
    expect(adminHod.role).toBe("admin");
    expect(adminHod.departmentId).toBe("foc-aids");

    async function idByTracking(trackingNumber: string): Promise<string> {
      const row = await getClient().execute({
        sql: "SELECT id FROM complaints WHERE tracking_number = ?",
        args: [trackingNumber],
      });
      return String(row.rows[0]?.id);
    }

    const aids = await submitComplaint(base, [], { ip: "127.0.0.51", appUrl: "http://localhost:3000" });
    const other = await submitComplaint(
      { ...base, departmentId: "foc-it", programme: "BS Information Technology", subject: "Lab access in another department" },
      [],
      { ip: "127.0.0.52", appUrl: "http://localhost:3000" },
    );
    const harassment = await submitComplaint(
      {
        ...base,
        category: "harassment",
        harassmentType: "other",
        subject: "Harassment report that an HoD must not see",
        description: "A confidential harassment narrative that must stay with the committee and the Vice Chancellor only.",
        studentName: "Confidential Student",
        studentEmail: "confidential.student@example.com",
        registrationNumber: "2022-AI-099",
      },
      [],
      { ip: "127.0.0.53", appUrl: "http://localhost:3000" },
    );

    const aidsId = await idByTracking(aids.trackingNumber);
    const otherId = await idByTracking(other.trackingNumber);
    const harassmentId = await idByTracking(harassment.trackingNumber);

    const visible = await getComplaintForUser(adminHod, aidsId);
    expect(visible.trackingNumber).toBe(aids.trackingNumber);
    const listed = await listComplaints(adminHod, {});
    expect(listed.items.some((item) => item.id === aidsId)).toBe(true);
    expect(listed.items.some((item) => item.id === otherId)).toBe(false);
    expect(listed.items.some((item) => item.id === harassmentId)).toBe(false);
    await expect(getComplaintForUser(adminHod, otherId)).rejects.toMatchObject({ status: 404 });
    await expect(getComplaintForUser(adminHod, harassmentId)).rejects.toMatchObject({ status: 404 });

    await applyComplaintAction(adminHod, aidsId, { type: "note", note: "HoD admin internal note" }, "http://localhost:3000");
    await applyComplaintAction(
      adminHod,
      aidsId,
      { type: "respond", status: "in_progress", message: "We are looking into the missing lecture materials." },
      "http://localhost:3000",
    );
    await applyComplaintAction(adminHod, aidsId, { type: "status", status: "resolved" }, "http://localhost:3000");
    const resolved = await getComplaintForUser(adminHod, aidsId);
    expect(resolved.status).toBe("resolved");
    expect(resolved.notes.some((note) => note.body === "HoD admin internal note")).toBe(true);

    const vc = await insertUser({
      email: "vc.adminhod.test@mnsuam.invalid",
      name: "Vice Chancellor Test",
      password: "ChangeMe_Now_12",
      role: "vice_chancellor",
      facultyId: null,
      departmentId: null,
    });
    await assignComplaint(vc, otherId, adminHod.id);
    const assigned = await getComplaintForUser(adminHod, otherId);
    expect(assigned.trackingNumber).toBe(other.trackingNumber);
    expect(assigned.assignees.some((item) => item.id === adminHod.id)).toBe(true);
    await applyComplaintAction(adminHod, otherId, { type: "status", status: "resolved" }, "http://localhost:3000");
    expect((await getComplaintForUser(adminHod, otherId)).status).toBe("resolved");
  });
});
