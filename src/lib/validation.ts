import { z } from "zod";
import { CATEGORY_IDS, FEEDBACK_KIND_IDS, SEMESTERS } from "./categories";
import { todayKarachi } from "./sla";

export function isPakistanMobile(input: string): boolean {
  return /^(\+92|0)3\d{9}$/.test(normalizePhone(input));
}

export function normalizePhone(input: string): string {
  return input.replace(/[\s-]/g, "");
}

export function isEmailAddress(input: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input);
}

export function isRegistrationNumber(input: string): boolean {
  return /^[A-Za-z0-9][A-Za-z0-9/-]{3,29}$/.test(input);
}

const optionalText = (max: number) => z.string().trim().max(max).optional().default("");

export const complaintSchema = z
  .object({
    category: z.enum(CATEGORY_IDS),
    harassmentType: z.enum(["sexual", "other"]).optional().or(z.literal("")).default(""),
    anonymous: z.boolean().optional().default(false),
    concernsDepartmentHead: z.boolean().default(false),
    facultyId: z.string().trim().min(1, "Choose a faculty.").max(80),
    departmentId: z.string().trim().min(1, "Choose a department.").max(80),
    programme: z.string().trim().min(2, "Enter your programme.").max(160),
    semester: z.enum(SEMESTERS, { errorMap: () => ({ message: "Choose your semester." }) }),
    subject: z.string().trim().min(8, "The subject needs at least 8 characters.").max(180),
    description: z.string().trim().min(30, "Describe what happened in at least a few sentences.").max(8000),
    desiredOutcome: optionalText(2000),
    incidentDate: optionalText(10),
    location: optionalText(200),
    respondentName: optionalText(160),
    studentName: optionalText(160),
    registrationNumber: optionalText(40),
    studentEmail: optionalText(160),
    studentPhone: optionalText(30),
    confirmTruth: z.boolean().refine((value) => value, "Please confirm the information is true to the best of your knowledge."),
    confirmPrivacy: z.boolean().refine((value) => value, "Please confirm you have read the privacy notice."),
    confirmNonRetaliation: z.boolean().refine((value) => value, "Please acknowledge the non-retaliation statement."),
    companyWebsite: z.string().max(200).optional().default(""),
  })
  .superRefine((value, ctx) => {
    if (value.companyWebsite.trim() !== "") {
      ctx.addIssue({ code: "custom", path: ["companyWebsite"], message: "The complaint could not be submitted." });
    }
    if (value.incidentDate && !/^\d{4}-\d{2}-\d{2}$/.test(value.incidentDate)) {
      ctx.addIssue({ code: "custom", path: ["incidentDate"], message: "Enter the date as YYYY-MM-DD." });
    } else if (value.incidentDate && value.incidentDate > todayKarachi()) {
      ctx.addIssue({ code: "custom", path: ["incidentDate"], message: "The incident date cannot be in the future." });
    }
    if (value.anonymous) {
      ctx.addIssue({
        code: "custom",
        path: ["anonymous"],
        message: "Anonymous complaints are not allowed. Please enter your name. Your name will remain strictly confidential.",
      });
    }
    if (value.studentName.trim().length < 3) {
      ctx.addIssue({
        code: "custom",
        path: ["studentName"],
        message: "Enter your full name. Your name is required for verification and will remain strictly confidential.",
      });
    }
    if (value.programme.trim().length < 2) {
      ctx.addIssue({ code: "custom", path: ["programme"], message: "Enter your programme." });
    }
    if (!isEmailAddress(value.studentEmail.trim().toLowerCase())) {
      ctx.addIssue({
        code: "custom",
        path: ["studentEmail"],
        message: "Enter a valid email address. Your contact details will remain strictly confidential.",
      });
    }
    if (!isPakistanMobile(value.studentPhone)) {
      ctx.addIssue({
        code: "custom",
        path: ["studentPhone"],
        message: "Enter a Pakistani mobile number, for example 03001234567. Your contact details will remain strictly confidential.",
      });
    }
    if (value.category === "harassment") {
      if (value.harassmentType !== "sexual" && value.harassmentType !== "other") {
        ctx.addIssue({
          code: "custom",
          path: ["harassmentType"],
          message: "Say whether this is sexual harassment or another form of harassment.",
        });
      }
      if (!isRegistrationNumber(value.registrationNumber.trim())) {
        ctx.addIssue({
          code: "custom",
          path: ["registrationNumber"],
          message: "Enter a valid registration or roll number.",
        });
      }
      return;
    }
    const registration = value.registrationNumber.trim();
    if (registration && !isRegistrationNumber(registration)) {
      ctx.addIssue({
        code: "custom",
        path: ["registrationNumber"],
        message: "Registration numbers use letters, numbers, and dashes only.",
      });
    }
  });

export type ComplaintInput = z.infer<typeof complaintSchema>;

export function fieldErrorsFromZod(error: z.ZodError): Record<string, string[]> {
  const flat = error.flatten().fieldErrors;
  const out: Record<string, string[]> = {};
  for (const [key, messages] of Object.entries(flat)) {
    if (messages && messages.length > 0) out[key] = messages;
  }
  return out;
}

/**
 * Feedback form. Like complaints, feedback is never anonymous: the name, programme,
 * semester, email and mobile number are all required.
 */
export const feedbackSchema = z.object({
  kind: z.enum(FEEDBACK_KIND_IDS, { errorMap: () => ({ message: "Choose the type of feedback." }) }),
  facultyId: z.string().trim().min(1, "Choose a faculty.").max(80),
  departmentId: z.string().trim().min(1, "Choose a department.").max(80),
  studentName: z.string().trim().min(3, "Enter your full name.").max(160),
  programme: z.string().trim().min(2, "Enter your programme.").max(160),
  semester: z.enum(SEMESTERS, { errorMap: () => ({ message: "Choose your semester." }) }),
  registrationNumber: optionalText(40),
  studentEmail: z
    .string()
    .trim()
    .max(160)
    .refine((value) => isEmailAddress(value.toLowerCase()), "Enter a valid email address."),
  studentPhone: z
    .string()
    .trim()
    .max(30)
    .refine((value) => isPakistanMobile(value), "Enter a Pakistani mobile number, for example 03001234567."),
  subject: z.string().trim().min(5, "The subject needs at least 5 characters.").max(180),
  message: z.string().trim().min(20, "Write at least a sentence or two.").max(4000),
  confirmPrivacy: z.boolean().refine((value) => value, "Please confirm you have read the privacy notice."),
  companyWebsite: z.string().max(200).optional().default(""),
}).superRefine((value, ctx) => {
  if (value.companyWebsite.trim() !== "") {
    ctx.addIssue({ code: "custom", path: ["companyWebsite"], message: "The feedback could not be submitted." });
  }
  const registration = value.registrationNumber.trim();
  if (registration && !isRegistrationNumber(registration)) {
    ctx.addIssue({
      code: "custom",
      path: ["registrationNumber"],
      message: "Registration numbers use letters, numbers, and dashes only.",
    });
  }
});

export type FeedbackInput = z.infer<typeof feedbackSchema>;
