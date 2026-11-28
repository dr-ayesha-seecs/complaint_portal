import { isCommitteeCategory } from "./policy";
import { isPlaceholderEmail } from "./ids";

export type RecipientRole = "chairperson" | "dean" | "harassment_focal" | "harassment_committee" | "vice_chancellor";

export type Recipient = {
  email: string;
  role: RecipientRole;
  placeholder: boolean;
};

export function buildRecipientList(input: {
  category: string;
  chairEmail?: string | null;
  deanEmail?: string | null;
  /** Official faculty dean mailbox, copied whenever the dean is notified. */
  deanOfficeEmail?: string | null;
  focalEmail?: string | null;
  committeeEmail?: string | null;
  vcEmail?: string | null;
  notifyChair?: boolean;
  notifyDean?: boolean;
  notifyVc?: boolean;
}): Recipient[] {
  const list: Recipient[] = [];
  const push = (email: string | null | undefined, role: RecipientRole) => {
    const trimmed = email?.trim();
    if (!trimmed) return;
    if (list.some((item) => item.email.toLowerCase() === trimmed.toLowerCase())) return;
    list.push({ email: trimmed, role, placeholder: isPlaceholderEmail(trimmed) });
  };

  if (isCommitteeCategory(input.category)) {
    // Bullying, discrimination and harassment: only the focal person, the
    // Committee and the Vice Chancellor. Chairpersons and deans are never told.
    push(input.focalEmail, "harassment_focal");
    push(input.committeeEmail, "harassment_committee");
    push(input.vcEmail, "vice_chancellor");
    return list;
  }
  if (input.notifyChair) push(input.chairEmail, "chairperson");
  // Fallback: no confirmed head for this department or office yet, so the dean
  // (for offices: the Registrar) receives it even when only the head was due.
  const chairMissing = !input.chairEmail?.trim() || isPlaceholderEmail(input.chairEmail.trim());
  if (input.notifyDean !== false || (input.notifyChair && chairMissing)) {
    push(input.deanEmail, "dean");
    push(input.deanOfficeEmail, "dean");
  }
  if (input.notifyVc) push(input.vcEmail, "vice_chancellor");
  return list;
}

export type FeedbackRecipientRole = "head" | "dean" | "student_council";

export type FeedbackRecipient = {
  email: string;
  role: FeedbackRecipientRole;
  placeholder: boolean;
};

/**
 * Feedback goes to the head of the department or office plus the Student Council. There is no
 * escalation and the Registrar, Dean and Vice Chancellor are not copied by default. Only when no
 * confirmed head address exists yet does it fall back to the dean (for offices: the Registrar),
 * the same fallback complaints use, so the message is never sent to nobody.
 */
export function buildFeedbackRecipientList(input: {
  headEmail?: string | null;
  deanEmail?: string | null;
  deanOfficeEmail?: string | null;
  councilEmail?: string | null;
}): FeedbackRecipient[] {
  const list: FeedbackRecipient[] = [];
  const push = (email: string | null | undefined, role: FeedbackRecipientRole) => {
    const trimmed = email?.trim();
    if (!trimmed) return;
    if (list.some((item) => item.email.toLowerCase() === trimmed.toLowerCase())) return;
    list.push({ email: trimmed, role, placeholder: isPlaceholderEmail(trimmed) });
  };
  push(input.headEmail, "head");
  const headMissing = !input.headEmail?.trim() || isPlaceholderEmail(input.headEmail.trim());
  if (headMissing) {
    push(input.deanEmail, "dean");
    push(input.deanOfficeEmail, "dean");
  }
  push(input.councilEmail, "student_council");
  return list;
}
