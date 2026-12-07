import { isCommitteeCategory } from "./policy";

export const ROLES = ["admin", "vice_chancellor", "dean", "chairperson", "staff", "harassment_focal", "student_council"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  admin: "System administrator",
  vice_chancellor: "Vice Chancellor",
  dean: "Dean",
  chairperson: "Chairperson",
  staff: "Complaints staff",
  harassment_focal: "Anti-bullying and harassment committee",
  student_council: "Student Council",
};

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  role: Role;
  facultyId: string | null;
  departmentId: string | null;
  active: boolean;
};

export function isRole(value: string): value is Role {
  return (ROLES as readonly string[]).includes(value);
}

export type ScopedComplaint = {
  facultyId: string;
  departmentId: string;
  category: string;
  /** When true, the department chairperson is excluded unless the VC assigns the file to them. */
  concernsDepartmentHead?: boolean;
};

export function assignmentError(
  role: Role,
  facultyId: string | null,
  departmentId: string | null,
  departmentFacultyId?: string | null,
): string | null {
  if (role === "admin") {
    if ((facultyId && !departmentId) || (!facultyId && departmentId)) {
      return "To add HoD access, assign both a faculty and a department. Leave both blank for administrator-only access.";
    }
    if (departmentId && departmentFacultyId && departmentFacultyId !== facultyId) {
      return "That department is not in the selected faculty.";
    }
    return null;
  }
  if (role === "vice_chancellor" || role === "harassment_focal" || role === "student_council") {
    if (facultyId || departmentId) return "This role covers the whole university and is not tied to one faculty.";
    return null;
  }
  if (role === "dean") {
    if (!facultyId) return "A dean must be assigned to a faculty.";
    if (departmentId) return "Assign a dean to a faculty, not to a single department.";
    return null;
  }
  if (role === "chairperson") {
    if (!facultyId || !departmentId) return "A chairperson must be assigned to a faculty and a department.";
    if (departmentFacultyId && departmentFacultyId !== facultyId) return "That department is not in the selected faculty.";
    return null;
  }
  if (role === "staff") {
    if (departmentId && !facultyId) return "Select the faculty as well as the department.";
    if (departmentId && departmentFacultyId && departmentFacultyId !== facultyId) {
      return "That department is not in the selected faculty.";
    }
    return null;
  }
  return "Unknown role.";
}

/**
 * Complaints are not anonymous (university policy, Nov 2026). Everyone who handles a
 * case sees the complainant's identity and contact details.
 *
 * Bullying, discrimination and harassment ("committee categories") are visible only to
 * the harassment focal person / committee and the Vice Chancellor. Deans, chairpersons,
 * complaints staff and the Student Council do not see them.
 *
 * The Student Council sees every other complaint across the university, with full
 * complainant details, and may add internal notes to follow up. It cannot change
 * status, respond formally, escalate or assign.
 *
 * System administrators do not see complaint contents unless they are also given a
 * department as HoD scope. That extra scope is limited to that department and follows
 * the same rules as a chairperson (no committee-category files). The Vice Chancellor
 * may also give one named person access to a single file by assigning it.
 */
/** True when an administrator has also been given a single department as HoD scope. */
export function adminHodDepartmentId(user: SessionUser): string | null {
  if (!user.active || user.role !== "admin" || !user.departmentId) return null;
  return user.departmentId;
}

export function canAccessComplaint(user: SessionUser, complaint: ScopedComplaint): boolean {
  if (!user.active) return false;
  if (user.role === "admin") {
    const departmentId = adminHodDepartmentId(user);
    if (!departmentId) return false;
    if (isCommitteeCategory(complaint.category)) return false;
    if (departmentId !== complaint.departmentId) return false;
    if (complaint.concernsDepartmentHead) return false;
    return true;
  }
  if (user.role === "vice_chancellor") return true;
  const committee = isCommitteeCategory(complaint.category);
  if (user.role === "harassment_focal") return committee;
  if (committee) return false;
  if (user.role === "student_council") return true;
  if (user.role === "dean") return Boolean(user.facultyId) && user.facultyId === complaint.facultyId;
  if (user.role === "chairperson") {
    if (!user.departmentId || user.departmentId !== complaint.departmentId) return false;
    if (complaint.concernsDepartmentHead) return false;
    return true;
  }
  if (user.role === "staff") {
    if (user.departmentId) return user.departmentId === complaint.departmentId;
    if (user.facultyId) return user.facultyId === complaint.facultyId;
    return true;
  }
  return false;
}

const COMMITTEE_SQL = "('harassment', 'discrimination', 'bullying_ragging')";

export function scopeClause(user: SessionUser, alias = "c"): { sql: string; args: string[] } {
  const column = (name: string) => `${alias}.${name}`;
  if (!user.active) return { sql: "0 = 1", args: [] };
  if (user.role === "admin") {
    const departmentId = adminHodDepartmentId(user);
    if (!departmentId) return { sql: "0 = 1", args: [] };
    // Same department scope as a chairperson, plus files the VC assigns to this account.
    return {
      sql: `((${column("department_id")} = ? AND ${column("category")} NOT IN ${COMMITTEE_SQL} AND ${column("concerns_department_head")} = 0) OR EXISTS (SELECT 1 FROM complaint_assignments a WHERE a.complaint_id = ${alias}.id AND a.user_id = ?))`,
      args: [departmentId, user.id],
    };
  }
  if (user.role === "vice_chancellor") return { sql: "1 = 1", args: [] };

  const notCommittee = `${column("category")} NOT IN ${COMMITTEE_SQL}`;
  let roleScope: { sql: string; args: string[] };
  if (user.role === "harassment_focal") roleScope = { sql: `${column("category")} IN ${COMMITTEE_SQL}`, args: [] };
  else if (user.role === "student_council") roleScope = { sql: notCommittee, args: [] };
  else if (user.role === "dean") {
    if (!user.facultyId) return { sql: "0 = 1", args: [] };
    roleScope = { sql: `${column("faculty_id")} = ? AND ${notCommittee}`, args: [user.facultyId] };
  } else if (user.role === "chairperson") {
    if (!user.departmentId) return { sql: "0 = 1", args: [] };
    roleScope = {
      sql: `${column("department_id")} = ? AND ${notCommittee} AND ${column("concerns_department_head")} = 0`,
      args: [user.departmentId],
    };
  } else if (user.role === "staff") {
    if (user.departmentId) roleScope = { sql: `${column("department_id")} = ? AND ${notCommittee}`, args: [user.departmentId] };
    else if (user.facultyId) roleScope = { sql: `${column("faculty_id")} = ? AND ${notCommittee}`, args: [user.facultyId] };
    else roleScope = { sql: notCommittee, args: [] };
  } else {
    return { sql: "0 = 1", args: [] };
  }

  return {
    sql: `(${roleScope.sql} OR EXISTS (SELECT 1 FROM complaint_assignments a WHERE a.complaint_id = ${alias}.id AND a.user_id = ?))`,
    args: [...roleScope.args, user.id],
  };
}

export function canManageDirectory(user: SessionUser): boolean {
  return user.active && user.role === "admin";
}

export function canManageUsers(user: SessionUser): boolean {
  return user.active && user.role === "admin";
}

export function canViewAudit(user: SessionUser): boolean {
  return user.active && user.role === "admin";
}

export function canViewComplaints(user: SessionUser): boolean {
  return user.active && (user.role !== "admin" || Boolean(adminHodDepartmentId(user)));
}

export function canHandleComplaint(user: SessionUser): boolean {
  if (!user.active) return false;
  if (user.role === "vice_chancellor" || user.role === "student_council") return false;
  if (user.role === "admin") return Boolean(adminHodDepartmentId(user));
  return true;
}

/** Accounts that may file complaints on behalf of students (and see a list of what they filed). */
export function canFileOnBehalf(user: SessionUser): boolean {
  return user.active && user.role === "student_council";
}

/** Roles that may be given access to a single complaint file by the Vice Chancellor. */
export function canReceiveAssignment(role: string, departmentId?: string | null): boolean {
  if (role === "student_council") return false;
  if (role === "admin") return Boolean(departmentId);
  return true;
}

export function canAssignComplaint(user: SessionUser): boolean {
  return user.active && user.role === "vice_chancellor";
}

export function canViewVisitStats(user: SessionUser): boolean {
  return user.active && (user.role === "admin" || user.role === "vice_chancellor");
}

/**
 * Feedback (suggestions, appreciation, course and facilities feedback) is not confidential.
 * Heads see the feedback for their own faculty or department. The Student Council and the
 * Vice Chancellor see all of it. The harassment committee account and system administrators
 * do not see feedback content.
 */
export type ScopedFeedback = { facultyId: string; departmentId: string };

export function canViewFeedback(user: SessionUser): boolean {
  return user.active && user.role !== "admin" && user.role !== "harassment_focal";
}

/** Heads (deans, chairpersons and complaints staff) acknowledge feedback and reply to it. */
export function canRespondToFeedback(user: SessionUser): boolean {
  return user.active && (user.role === "dean" || user.role === "chairperson" || user.role === "staff");
}

export function canAccessFeedback(user: SessionUser, feedback: ScopedFeedback): boolean {
  if (!canViewFeedback(user)) return false;
  if (user.role === "vice_chancellor" || user.role === "student_council") return true;
  if (user.role === "dean") return Boolean(user.facultyId) && user.facultyId === feedback.facultyId;
  if (user.role === "chairperson") return Boolean(user.departmentId) && user.departmentId === feedback.departmentId;
  if (user.role === "staff") {
    if (user.departmentId) return user.departmentId === feedback.departmentId;
    if (user.facultyId) return user.facultyId === feedback.facultyId;
    return true;
  }
  return false;
}

export function feedbackScopeClause(user: SessionUser, alias = "fb"): { sql: string; args: string[] } {
  const column = (name: string) => `${alias}.${name}`;
  if (!canViewFeedback(user)) return { sql: "0 = 1", args: [] };
  if (user.role === "vice_chancellor" || user.role === "student_council") return { sql: "1 = 1", args: [] };
  if (user.role === "dean") {
    return user.facultyId ? { sql: `${column("faculty_id")} = ?`, args: [user.facultyId] } : { sql: "0 = 1", args: [] };
  }
  if (user.role === "chairperson") {
    return user.departmentId ? { sql: `${column("department_id")} = ?`, args: [user.departmentId] } : { sql: "0 = 1", args: [] };
  }
  if (user.role === "staff") {
    if (user.departmentId) return { sql: `${column("department_id")} = ?`, args: [user.departmentId] };
    if (user.facultyId) return { sql: `${column("faculty_id")} = ?`, args: [user.facultyId] };
    return { sql: "1 = 1", args: [] };
  }
  return { sql: "0 = 1", args: [] };
}
