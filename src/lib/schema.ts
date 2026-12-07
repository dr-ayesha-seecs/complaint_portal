export const SCHEMA_VERSION = "006_admin_hod_scope";

/** 005_feedback. Only CREATE ... IF NOT EXISTS, so it is safe to run any number of times. */
export const FEEDBACK_MIGRATION_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS feedback (
    id TEXT PRIMARY KEY,
    tracking_number TEXT NOT NULL UNIQUE,
    secret_key_hash TEXT NOT NULL,
    kind TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'new',
    faculty_id TEXT NOT NULL,
    department_id TEXT NOT NULL,
    programme TEXT NOT NULL,
    semester TEXT NOT NULL,
    subject TEXT NOT NULL,
    message TEXT NOT NULL,
    student_name TEXT NOT NULL,
    registration_number TEXT,
    student_email TEXT NOT NULL,
    student_phone TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    acknowledged_at TEXT,
    acknowledged_by TEXT,
    ip_hash TEXT,
    FOREIGN KEY (faculty_id) REFERENCES faculties(id),
    FOREIGN KEY (department_id) REFERENCES departments(id)
  )`,
  `CREATE TABLE IF NOT EXISTS feedback_replies (
    id TEXT PRIMARY KEY,
    feedback_id TEXT NOT NULL,
    author_id TEXT NOT NULL,
    body TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (feedback_id) REFERENCES feedback(id),
    FOREIGN KEY (author_id) REFERENCES users(id)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_feedback_status ON feedback(status)`,
  `CREATE INDEX IF NOT EXISTS idx_feedback_kind ON feedback(kind)`,
  `CREATE INDEX IF NOT EXISTS idx_feedback_department ON feedback(department_id)`,
  `CREATE INDEX IF NOT EXISTS idx_feedback_faculty ON feedback(faculty_id)`,
  `CREATE INDEX IF NOT EXISTS idx_feedback_created ON feedback(created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_feedback_replies_feedback ON feedback_replies(feedback_id)`,
];

export const SCHEMA_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS schema_migrations (
    id TEXT PRIMARY KEY,
    applied_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS faculties (
    id TEXT PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    name_ur TEXT NOT NULL DEFAULT '',
    dean_name TEXT NOT NULL,
    dean_email TEXT NOT NULL,
    email_is_placeholder INTEGER NOT NULL DEFAULT 1,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS departments (
    id TEXT PRIMARY KEY,
    faculty_id TEXT NOT NULL,
    code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    name_ur TEXT NOT NULL DEFAULT '',
    chairperson_name TEXT NOT NULL,
    chairperson_email TEXT NOT NULL,
    email_is_placeholder INTEGER NOT NULL DEFAULT 1,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (faculty_id) REFERENCES faculties(id)
  )`,
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL,
    faculty_id TEXT,
    department_id TEXT,
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id)
  )`,
  `CREATE TABLE IF NOT EXISTS complaints (
    id TEXT PRIMARY KEY,
    tracking_number TEXT NOT NULL UNIQUE,
    secret_key_hash TEXT NOT NULL,
    category TEXT NOT NULL,
    harassment_type TEXT,
    is_anonymous INTEGER NOT NULL,
    concerns_department_head INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL,
    faculty_id TEXT NOT NULL,
    department_id TEXT NOT NULL,
    programme TEXT NOT NULL,
    semester TEXT NOT NULL,
    subject TEXT NOT NULL,
    description TEXT NOT NULL,
    desired_outcome TEXT,
    incident_date TEXT,
    location TEXT,
    respondent_name TEXT,
    student_name TEXT,
    registration_number TEXT,
    student_email TEXT,
    student_phone TEXT,
    sla_profile TEXT NOT NULL,
    escalation_level INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    acknowledged_at TEXT,
    ack_due_at TEXT NOT NULL,
    initial_due_at TEXT NOT NULL,
    due_at TEXT NOT NULL,
    resolved_at TEXT,
    appeal_deadline TEXT,
    ip_hash TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS attachments (
    id TEXT PRIMARY KEY,
    complaint_id TEXT NOT NULL,
    filename TEXT NOT NULL,
    mime TEXT NOT NULL,
    size INTEGER NOT NULL,
    data BLOB NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (complaint_id) REFERENCES complaints(id)
  )`,
  `CREATE TABLE IF NOT EXISTS complaint_events (
    id TEXT PRIMARY KEY,
    complaint_id TEXT NOT NULL,
    actor_id TEXT,
    event_type TEXT NOT NULL,
    from_status TEXT,
    to_status TEXT,
    public_message TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (complaint_id) REFERENCES complaints(id)
  )`,
  `CREATE TABLE IF NOT EXISTS internal_notes (
    id TEXT PRIMARY KEY,
    complaint_id TEXT NOT NULL,
    author_id TEXT NOT NULL,
    body TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    actor_id TEXT,
    action TEXT NOT NULL,
    entity TEXT NOT NULL,
    entity_id TEXT,
    ip_hash TEXT,
    meta TEXT,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS mail_log (
    id TEXT PRIMARY KEY,
    complaint_id TEXT,
    to_address TEXT NOT NULL,
    subject TEXT NOT NULL,
    body TEXT NOT NULL,
    provider TEXT NOT NULL,
    status TEXT NOT NULL,
    error TEXT,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS rate_limits (
    key TEXT PRIMARY KEY,
    count INTEGER NOT NULL,
    window_start INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_departments_faculty ON departments(faculty_id)`,
  `CREATE INDEX IF NOT EXISTS idx_complaints_status ON complaints(status)`,
  `CREATE INDEX IF NOT EXISTS idx_complaints_department ON complaints(department_id)`,
  `CREATE INDEX IF NOT EXISTS idx_complaints_faculty ON complaints(faculty_id)`,
  `CREATE INDEX IF NOT EXISTS idx_complaints_created ON complaints(created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_events_complaint ON complaint_events(complaint_id)`,
  `CREATE INDEX IF NOT EXISTS idx_notes_complaint ON internal_notes(complaint_id)`,
  `CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_mail_complaint ON mail_log(complaint_id)`,
  `CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id)`,
  `CREATE TABLE IF NOT EXISTS complaint_assignments (
    id TEXT PRIMARY KEY,
    complaint_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    assigned_by TEXT NOT NULL,
    created_at TEXT NOT NULL,
    UNIQUE(complaint_id, user_id),
    FOREIGN KEY (complaint_id) REFERENCES complaints(id),
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (assigned_by) REFERENCES users(id)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_assignments_user ON complaint_assignments(user_id)`,
  `CREATE INDEX IF NOT EXISTS idx_assignments_complaint ON complaint_assignments(complaint_id)`,
];

/** Applied after 001_init on existing databases, without re-running the original DDL. */
export const LATER_MIGRATIONS: { id: string; statements: string[] }[] = [
  {
    id: "002_page_visits",
    statements: [
      `CREATE TABLE IF NOT EXISTS page_visit_counts (
        day TEXT NOT NULL,
        path TEXT NOT NULL,
        count INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (day, path)
      )`,
    ],
  },
  {
    // Student Council accounts file complaints on behalf of students.
    id: "003_filed_by_user",
    statements: [
      `ALTER TABLE complaints ADD COLUMN filed_by_user_id TEXT`,
      `CREATE INDEX IF NOT EXISTS idx_complaints_filed_by ON complaints(filed_by_user_id)`,
    ],
  },
  {
    // Retired (Nov 2026 policy: complaints are not anonymous). The column stays, unused,
    // because it is already applied to the production database.
    id: "004_council_name_consent",
    statements: [`ALTER TABLE complaints ADD COLUMN share_name_with_council INTEGER NOT NULL DEFAULT 0`],
  },
  {
    // Feedback (suggestions, appreciation, course and facilities feedback) is kept apart from
    // complaints: its own tables, its own FB- tracking numbers, and no escalation clock.
    // Every statement is idempotent. scripts/migrate-feedback.ts runs the same list on its own.
    id: "005_feedback",
    statements: FEEDBACK_MIGRATION_STATEMENTS,
  },
  {
    // Optional HoD scope on a system administrator (faculty_id + department_id).
    // Sets the known admin account to the Department of Artificial Intelligence
    // and Data Science only if it does not already have a department. Safe to
    // run twice: the WHERE clause makes a second run a no-op once set, and
    // ensureDatabase records the migration id after the first successful run.
    id: "006_admin_hod_scope",
    statements: [
      `UPDATE users
       SET faculty_id = 'foc',
           department_id = 'foc-aids',
           updated_at = datetime('now')
       WHERE lower(email) = 'ayesha.hakim@mnsuam.edu.pk'
         AND role = 'admin'
         AND department_id IS NULL`,
    ],
  },
];
