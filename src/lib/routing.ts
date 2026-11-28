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
  // Fallback: no confirmed head for this department, or an office with no
  // published Director/PO mailbox, so the dean (for offices: the Registrar)
  // receives it even when only the head was due.
  const chairMissing = !input.chairEmail?.trim() || isPlaceholderEmail(input.chairEmail.trim());
  if (input.notifyDean !== false || (input.notifyChair && chairMissing)) {
    push(input.deanEmail, "dean");
    push(input.deanOfficeEmail, "dean");
  }
  if (input.notifyVc) push(input.vcEmail, "vice_chancellor");
  return list;
}
