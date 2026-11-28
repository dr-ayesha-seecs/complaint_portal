import { categoryLabel, feedbackKindLabel } from "./categories";
import { isCommitteeCategory } from "./policy";
import { formatDateTime } from "./format";
import type { FeedbackRecipientRole, RecipientRole } from "./routing";
import { UNIVERSITY_ADDRESS, UNIVERSITY_NAME, UNIVERSITY_SHORT } from "./university";

export const SYSTEM_GENERATED_FOOTER =
  "This is a system-generated email sent automatically by the MNSUAM Complaints Portal. Replies to this email go to the portal administrators.";

function withSystemFooter(body: string): string {
  return `${body.replace(/\n+$/, "")}\n\n${SYSTEM_GENERATED_FOOTER}`;
}

const ROLE_LINE: Record<RecipientRole, string> = {
  chairperson: "You are receiving this because you are recorded as the chairperson of the department.",
  dean: "You are receiving this because you are recorded as the dean of the faculty.",
  harassment_focal: "You are receiving this as a designated contact for a bullying, discrimination or harassment complaint.",
  harassment_committee: "You are receiving this as a designated contact for a bullying, discrimination or harassment complaint.",
  vice_chancellor: "You are receiving this because the complaint has been escalated to the Vice Chancellor.",
};

export function staffEmail(input: {
  role: RecipientRole;
  trackingNumber: string;
  category: string;
  subject: string;
  description: string;
  departmentName: string;
  facultyName: string;
  anonymous: boolean;
  concernsDepartmentHead: boolean;
  dueAt: string;
  appUrl: string;
  escalationNote?: string;
}): { subject: string; text: string } {
  const link = `${input.appUrl}/dashboard/complaints`;
  if (isCommitteeCategory(input.category)) {
    const kind =
      input.category === "harassment"
        ? "Harassment"
        : input.category === "bullying_ragging"
          ? "Bullying or ragging"
          : "Discrimination";
    return {
      subject: `[Confidential] ${kind} complaint ${input.trackingNumber}`,
      text: withSystemFooter([
        "CONFIDENTIAL — do not forward.",
        "",
        ROLE_LINE[input.role],
        "",
        `A ${kind.toLowerCase()} complaint has been filed with tracking number ${input.trackingNumber}.`,
        `Department: ${input.departmentName}`,
        `Faculty: ${input.facultyName}`,
        `Response due: ${formatDateTime(input.dueAt)} (Pakistan time)`,
        input.concernsDepartmentHead
          ? "The student indicated that the head of department is involved, so the chairperson was not copied."
          : "",
        input.escalationNote ?? "",
        "",
        "The complainant's identity and the narrative are visible only after you sign in to the portal.",
        "Handle this under the university's Anti-Bullying and Harassment Policy. Aim to complete the investigation within 45 days where possible. Confirm remedial action to the dean or director within 14 days.",
        "Retaliation against the complainant or a witness is prohibited.",
        "",
        `Sign in: ${input.appUrl}/login`,
        `Complaint desk: ${link}`,
        "",
        UNIVERSITY_NAME,
        "Students Complaints Portal",
      ]
        .filter((line) => line !== "")
        .join("\n")),
    };
  }

  const excerpt = input.description.length > 500 ? `${input.description.slice(0, 500)}…` : input.description;
  return {
    subject: `Student complaint ${input.trackingNumber} — ${categoryLabel(input.category)}`,
    text: withSystemFooter([
      ROLE_LINE[input.role],
      "",
      `Tracking number: ${input.trackingNumber}`,
      `Category: ${categoryLabel(input.category)}`,
      `Faculty: ${input.facultyName}`,
      `Department: ${input.departmentName}`,
      `Subject: ${input.subject}`,
      `Filed: ${input.anonymous ? "without the student's name (historical file)" : "with the student's name on the file — keep confidential"}`,
      `Response due: ${formatDateTime(input.dueAt)} (Pakistan time)`,
      input.concernsDepartmentHead
        ? "The student indicated that the head of department is involved, so the chairperson was not copied."
        : "",
      input.escalationNote ?? "",
      "",
      "Summary:",
      excerpt,
      "",
      "Please sign in for the full file, attachments, and to record a response.",
      `Sign in: ${input.appUrl}/login`,
      "",
      "Keep this message limited to staff who need it to deal with the complaint.",
      "",
      UNIVERSITY_NAME,
      "Students Complaints Portal",
    ]
      .filter((line) => line !== "")
      .join("\n")),
  };
}

export function studentEmail(input: {
  trackingNumber: string;
  secretKey: string;
  category: string;
  dueAt: string;
  appUrl: string;
  harassment: boolean;
}): { subject: string; text: string } {
  return {
    subject: `${UNIVERSITY_SHORT} complaint received — ${input.trackingNumber}`,
    text: withSystemFooter([
      `Your complaint has been received by ${UNIVERSITY_NAME}.`,
      "",
      `Tracking number: ${input.trackingNumber}`,
      `Secret key: ${input.secretKey}`,
      "",
      "Keep both. Anyone who has the tracking number and the key can see the status of this complaint.",
      `Track it at: ${input.appUrl}/track`,
      "",
      `Category: ${categoryLabel(input.category)}`,
      `Target response date: ${formatDateTime(input.dueAt)} (Pakistan time)`,
      "",
      input.harassment
        ? "This file is confidential and will be handled under the university's Anti-Bullying and Harassment Policy. The university prohibits retaliation against you, against a witness, or against anyone associated with you. The investigation should be completed within 45 days where possible. If more time is needed, you will be told. You may ask the Registrar or the Vice Chancellor to review how the file was handled."
        : "The department and the dean have been notified. A member of staff should acknowledge the file within 2 working days, and the target for a written outcome is 20 working days. You may ask for the outcome to be reviewed within 10 working days.",
      "",
      "Making a complaint in good faith must not affect your studies, residence, grades, or employment at the university.",
      "",
      "If you are in immediate danger, contact campus security or the police. This mailbox is not an emergency service.",
      "",
      UNIVERSITY_NAME,
      UNIVERSITY_ADDRESS,
    ].join("\n")),
  };
}

export function studentUpdateEmail(input: {
  trackingNumber: string;
  statusLabel: string;
  message: string;
  appUrl: string;
}): { subject: string; text: string } {
  return {
    subject: `Update on complaint ${input.trackingNumber}`,
    text: withSystemFooter([
      `There is an update on complaint ${input.trackingNumber}.`,
      `Status: ${input.statusLabel}`,
      "",
      input.message,
      "",
      `Track the complaint with your tracking number and secret key: ${input.appUrl}/track`,
      "",
      UNIVERSITY_NAME,
    ].join("\n")),
  };
}

const FEEDBACK_ROLE_LINE: Record<FeedbackRecipientRole, string> = {
  head: "You are receiving this because you are recorded as the head of the department or office this feedback is about.",
  dean: "You are receiving this because no head of department or office is recorded yet, so it was sent to the dean (or the Registrar for offices).",
  student_council: "You are receiving this copy as the Student Council.",
};

/** Feedback notice for the head and the Student Council. No escalation, no deadline. */
export function feedbackStaffEmail(input: {
  role: FeedbackRecipientRole;
  trackingNumber: string;
  kind: string;
  subject: string;
  message: string;
  departmentName: string;
  facultyName: string;
  appUrl: string;
}): { subject: string; text: string } {
  const excerpt = input.message.length > 500 ? `${input.message.slice(0, 500)}…` : input.message;
  return {
    subject: `Student feedback ${input.trackingNumber} — ${feedbackKindLabel(input.kind)}`,
    text: withSystemFooter([
      FEEDBACK_ROLE_LINE[input.role],
      "",
      `Reference: ${input.trackingNumber}`,
      `Type: ${feedbackKindLabel(input.kind)}`,
      `Faculty: ${input.facultyName}`,
      `Department or office: ${input.departmentName}`,
      `Subject: ${input.subject}`,
      "",
      excerpt,
      "",
      "This is feedback, not a complaint. There is no deadline or escalation. Heads can acknowledge it and add a reply after signing in. The sender's name and contact details are visible there.",
      `Sign in: ${input.appUrl}/login`,
      `Feedback list: ${input.appUrl}/dashboard/feedback`,
      "",
      UNIVERSITY_NAME,
      "Students Complaints and Feedback Portal",
    ].join("\n")),
  };
}

export function feedbackReceiptEmail(input: {
  trackingNumber: string;
  secretKey: string;
  kind: string;
  appUrl: string;
}): { subject: string; text: string } {
  return {
    subject: `${UNIVERSITY_SHORT} feedback received — ${input.trackingNumber}`,
    text: withSystemFooter([
      `Thank you. Your feedback has been received by ${UNIVERSITY_NAME}.`,
      "",
      `Reference: ${input.trackingNumber}`,
      `Secret key: ${input.secretKey}`,
      "",
      "Keep both. You can use them to see when the department or office has acknowledged your feedback and read any reply.",
      `Check it at: ${input.appUrl}/feedback/track`,
      "",
      `Type: ${feedbackKindLabel(input.kind)}`,
      "The head of the department or office and the Student Council have been sent a copy.",
      "",
      UNIVERSITY_NAME,
      UNIVERSITY_ADDRESS,
    ].join("\n")),
  };
}

export function feedbackReplyEmail(input: {
  trackingNumber: string;
  message: string;
  appUrl: string;
}): { subject: string; text: string } {
  return {
    subject: `Reply to your feedback ${input.trackingNumber}`,
    text: withSystemFooter([
      `There is a reply to your feedback ${input.trackingNumber}.`,
      "",
      input.message,
      "",
      `You can also read it with your reference and secret key: ${input.appUrl}/feedback/track`,
      "",
      UNIVERSITY_NAME,
    ].join("\n")),
  };
}
