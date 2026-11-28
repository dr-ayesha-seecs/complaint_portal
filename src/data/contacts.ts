/**
 * Confirmed contact addresses applied on boot by syncContacts() in src/lib/db.ts.
 * Only rows that still hold a placeholder are filled; addresses edited in
 * Dashboard → Contacts are never overwritten.
 * Generated from data/directory.csv (FIS feed + mnsuam.edu.pk pages).
 */
export type ContactUpdate = {
  kind: "dean" | "chairperson";
  /** faculties.id for a dean, departments.id for a chairperson */
  id: string;
  name: string;
  email: string;
  source: string;
  /** Earlier addresses this entry may overwrite even though they are not placeholders. */
  replaces?: string[];
};

/**
 * Deans are notified at their own address; the official faculty dean mailbox
 * (DEAN_OFFICE_MAILBOXES) is copied on every dean notification.
 * Chairpersons replace the .invalid placeholders.
 * Departments and offices with no confirmed mailbox stay placeholders
 * (see data/directory.csv): faes-forestry, fssh-extension, fssh-islamic,
 * fssh-english, fssh-cassp, fabset-aiet, fabset-energy, admin-access,
 * admin-dsa, admin-hostel, admin-transport, admin-del and admin-planning
 * (those offices fall back to the Registrar).
 */
export const CONTACT_UPDATES: ContactUpdate[] = [
  { kind: "dean", id: "faes", name: "Prof. Dr. Muhammad Hammad Nadeem Tahir", email: "hammad.nadeem@mnsuam.edu.pk", source: "owner confirmation 28 Nov 2026 (t127u)", replaces: ["dean.faes@mnsuam.edu.pk", "shafqat.saeed@mnsuam.edu.pk"] }, // owner named new Dean FA&ES; official faculty mailbox dean.faes@ is still copied
  { kind: "dean", id: "ffhs", name: "Prof. Dr. Umar Farooq", email: "umar.farooq@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/images/2025/PostPros.pdf", replaces: ["dean.ffhs@mnsuam.edu.pk"] }, // medium
  { kind: "dean", id: "fssh", name: "Prof. Dr. Irfan Ahmad Baig", email: "irfan.baig@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/images/2025/PostPros.pdf", replaces: ["dean.fssh@mnsuam.edu.pk"] }, // owner confirmed still Dean FSS&H (28 Nov 2026); FIS experience record is out of date
  { kind: "dean", id: "fvas", name: "Prof. Dr. Muhammad Asif Raza", email: "asif.raza@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/images/2025/PostPros.pdf", replaces: ["dean.fvas@mnsuam.edu.pk"] }, // medium
  { kind: "dean", id: "foc", name: "Prof. Dr. Salman Qadri", email: "salman.qadri@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/academics/faculty-of-computing/", replaces: ["dean.foc@mnsuam.edu.pk"] }, // high (owner confirmed)
  { kind: "dean", id: "fabset", name: "Prof. Dr. Umar Farooq", email: "umar.farooq@mnsuam.edu.pk", source: "https://fis.mnsuam.edu.pk/api-cache/staff/26.json", replaces: ["dean.fabset@mnsuam.edu.pk", "hammad.nadeem@mnsuam.edu.pk", "alamgir.khan@mnsuam.edu.pk"] }, // owner confirmed Dean of both FF&HS and FABSET (28 Nov 2026)
  { kind: "chairperson", id: "faes-agronomy", name: "Prof. Dr. Abdul Ghaffar", email: "abdul.ghaffar@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/images/2025/UndergraduateProspectus2025_compressed.pdf" },  // medium confidence
  { kind: "chairperson", id: "faes-horticulture", name: "Dr. Kashif Razzaq", email: "kashif.razzaq@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/images/2025/UndergraduateProspectus2025_compressed.pdf" },  // medium confidence
  { kind: "chairperson", id: "faes-soil", name: "Prof. Dr. Tanveer Ul Haq", email: "tanveer.ulhaq@mnsuam.edu.pk", source: "https://fis.mnsuam.edu.pk/api-cache/staff/45.json" },  // high confidence
  { kind: "chairperson", id: "faes-ipbb", name: "Prof. Dr. Muhammad Hammad Nadeem Tahir", email: "hammad.nadeem@mnsuam.edu.pk", source: "owner confirmation 28 Nov 2026 (t129u)" }, // also Dean FA&ES; complaints reach him as chair and as dean
  { kind: "chairperson", id: "faes-ipp", name: "Prof. Dr. Muhammad Ashfaq", email: "mashfaq@mnsuam.edu.pk", source: "https://fis.mnsuam.edu.pk/api-cache/staff/89.json" },  // medium confidence
  { kind: "chairperson", id: "ffhs-fst", name: "Dr. Muhammad Shahbaz", email: "shahbaz.ft@mnsuam.edu.pk", source: "https://fis.mnsuam.edu.pk/api-cache/staff/12.json" },  // high confidence
  { kind: "chairperson", id: "ffhs-hnd", name: "Prof. Dr. Umar Farooq", email: "umar.farooq@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/images/2025/UndergraduateProspectus2025_compressed.pdf" },  // medium confidence
  { kind: "chairperson", id: "ffhs-home", name: "Dr. Ambreen Naz", email: "ambreen.naz@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/images/2025/UndergraduateProspectus2025_compressed.pdf" },  // medium confidence
  { kind: "chairperson", id: "fssh-are", name: "Prof. Dr. Nasir Nadeem", email: "nasir.nadeem@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/images/2025/UndergraduateProspectus2025_compressed.pdf" },  // medium confidence
  { kind: "chairperson", id: "fssh-aed", name: "Prof. Dr. Mubashir Mehdi", email: "mubashir.mehdi@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/images/2025/UndergraduateProspectus2025_compressed.pdf", replaces: ["mubashir.medhi@mnsuam.edu.pk"] }, // owner confirmed spelling (FIS shows medhi)
  { kind: "chairperson", id: "fssh-doce", name: "Dr. Muhammad Usman Jamshaid", email: "usman.jamshaid@mnsuam.edu.pk", source: "https://fis.mnsuam.edu.pk/api-cache/staff/38.json" },  // high confidence (owner confirmed)
  { kind: "chairperson", id: "fvas-pathobiology", name: "Prof. Dr. Muhammad Asif Raza", email: "asif.raza@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/images/2025/UndergraduateProspectus2025_compressed.pdf" },  // medium confidence
  { kind: "chairperson", id: "fvas-animal", name: "Prof. Dr. Junaid Ali Khan", email: "junaidali.khan@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/images/2025/UndergraduateProspectus2025_compressed.pdf" },  // medium confidence
  { kind: "chairperson", id: "fvas-clinical", name: "Prof. Dr. Muhammad Asif Raza", email: "asif.raza@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/images/2025/UndergraduateProspectus2025_compressed.pdf" },  // medium confidence
  { kind: "chairperson", id: "fvas-zwf", name: "Prof. Dr. Muhammad Asif Raza", email: "asif.raza@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/images/2025/UndergraduateProspectus2025_compressed.pdf" },  // medium confidence
  { kind: "chairperson", id: "fvas-biochem", name: "Prof. Dr. Junaid Ali Khan", email: "junaidali.khan@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/images/2025/UndergraduateProspectus2025_compressed.pdf" },  // medium confidence
  { kind: "chairperson", id: "fvas-poultry", name: "Prof. Dr. Junaid Ali Khan", email: "junaidali.khan@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/images/2025/PostPros.pdf" },  // medium confidence
  { kind: "chairperson", id: "fvas-pharmacy", name: "Prof. Dr. Muhammad Asif Raza", email: "asif.raza@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/images/2025/UndergraduateProspectus2025_compressed.pdf" },  // medium confidence
  { kind: "chairperson", id: "fabset-agen", name: "Engr. Dr. Sarfraz Hashim", email: "sarfraz.hashim@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/images/2025/UndergraduateProspectus2025_compressed.pdf" },  // medium confidence
  { kind: "chairperson", id: "foc-it", name: "Prof. Dr. Abdul Razzaq", email: "abdul.razzaq@mnsuam.edu.pk", source: "https://fis.mnsuam.edu.pk/api-cache/staff/1.json" },  // high confidence
  { kind: "chairperson", id: "foc-aids", name: "Prof. Dr. Ayesha Hakim", email: "ayesha.hakim@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/people/dr-ayesha-hakim/" },  // medium confidence
  { kind: "chairperson", id: "faes-climate", name: "Dr. Muqarrab Ali", email: "muqarrab.ali@mnsuam.edu.pk", source: "https://fis.mnsuam.edu.pk/api-cache/staff/100.json" }, // owner confirmed chairman (t112u); email from live FIS
  // University Administration offices, from https://mnsuam.edu.pk/offices/ and its linked
  // office/staff pages (fetched 28 Nov 2026). Complaint email goes only to the office
  // Director or Principal Officer mailbox listed there. The Registrar is the fallback
  // only where no mailbox is published: Admissions, Students Affairs, Hall Warden,
  // Transport, Disability coordination, External Linkages, and Planning & Development.
  { kind: "dean", id: "admin", name: "Mr. Imran Mahmood, Registrar", email: "registrar@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/offices/office-of-the-registrar/staff-profile/" }, // fallback only for offices with no listed mailbox
  { kind: "chairperson", id: "admin-registrar", name: "Mr. Imran Mahmood, Registrar", email: "registrar@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/offices/office-of-the-registrar/staff-profile/" },
  { kind: "chairperson", id: "admin-treasurer", name: "Muhammad Rafiq Farooqi, Treasurer", email: "treasurer@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/offices/office-of-the-treasurer/" },
  { kind: "chairperson", id: "admin-exams", name: "Mr. Zulfiqar Ali Tabassum, Controller of Examinations", email: "controller.exams@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/offices/controller-examination-office/administration-and-staff/" },
  { kind: "chairperson", id: "admin-admissions", name: "Registrar (no Admissions mailbox on mnsuam.edu.pk/offices/)", email: "registrar@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/admissions/" }, // FALLBACK
  { kind: "chairperson", id: "admin-library", name: "Central Library", email: "library@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/academics/central-library/contact-us/", replaces: ["chief.librarian@mnsuam.edu.pk"] },
  { kind: "chairperson", id: "admin-its", name: "Dr. Abdul Razzaq, Director I.T.", email: "abdul.razzaq@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/offices/directorate-of-it/staff-profile/", replaces: ["irfan.baig@mnsuam.edu.pk"] },
  { kind: "chairperson", id: "admin-security", name: "Maj. (Retd.) Shakil Ahmad, Chief Security Officer", email: "cso@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/offices/directorate-of-estate-management/staff/" },
  { kind: "chairperson", id: "admin-estate", name: "Dr. Tanveer Ahmad, Director Estate Management & Security", email: "dem@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/offices/directorate-of-estate-management/staff/" },
  { kind: "chairperson", id: "admin-qec", name: "Dr. Amar Matloob, Director QEC", email: "qec@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/offices/quality-enhancement-cell-qec/contact-us/" },
  { kind: "chairperson", id: "admin-finaid", name: "Dr. Kashif Razzaq, Director Financial Assistance", email: "dfa@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/students/scholarships/staff-members/", replaces: ["kashif.razzaq@mnsuam.edu.pk"] },
  { kind: "chairperson", id: "admin-sports", name: "Muhammad Arqam Iqbal, Director Sports", email: "director.sports@mnsuam.edu.pk", source: "owner confirmation 28 Nov 2026 (t128u); official email from https://fis.mnsuam.edu.pk/api-cache/staff/30.json", replaces: ["sports@mnsuam.edu.pk"] },
  { kind: "chairperson", id: "admin-prp", name: "Riaz Ahmad, Deputy Registrar (PRP)", email: "pro@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/offices/public-relations-and-publications-prp/staff/" },
  { kind: "chairperson", id: "admin-dgs", name: "Dr. Rao Muhammad Ikram, Director Graduate Studies", email: "rao.ikram@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/offices/directorate-of-graduate-studies/staff-members/" },
  { kind: "chairperson", id: "admin-biaec", name: "Prof. Dr. Mubashir Mehdi, Director BIAEC", email: "mubashir.mehdi@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/offices/office-of-biaec/staff-members/" },
  { kind: "chairperson", id: "admin-oric", name: "Prof. Dr. Mubashir Mehdi, Director ORIC", email: "mubashir.mehdi@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/research/office-of-research-innovation-and-commercialization-oric/staff-members/" },
  { kind: "chairperson", id: "foc-cs", name: "Prof. Dr. Salman Qadri", email: "salman.qadri@mnsuam.edu.pk", source: "owner confirmation 28 Nov 2026" }, // owner confirmed
  { kind: "chairperson", id: "fssh-statistics", name: "Dr. Sarfraz Hashim", email: "sarfraz.hashim@mnsuam.edu.pk", source: "https://fis.mnsuam.edu.pk/api-cache/staff/52.json" }, // owner named HoD; email from live FIS
];

/** Official faculty dean mailboxes printed in the 2025-26 prospectuses. */
export const DEAN_OFFICE_MAILBOXES: Record<string, string> = {
  faes: "dean.faes@mnsuam.edu.pk",
  fvas: "dean.fvas@mnsuam.edu.pk",
  ffhs: "dean.ffhs@mnsuam.edu.pk",
  fssh: "dean.fssh@mnsuam.edu.pk",
};

export function deanOfficeMailbox(facultyId: string): string | null {
  return DEAN_OFFICE_MAILBOXES[facultyId] ?? null;
}

export const SETTING_UPDATES: Record<string, string> = {
  vc_notification_email: "vc@mnsuam.edu.pk",
  harassment_focal_name: "Ms. Somiya Ambreen",
  harassment_focal_email: "somiya.ambreen@mnsuam.edu.pk",
  // Owner decision 28 Nov 2026: Ms. Somiya Ambreen also receives committee notices.
  harassment_committee_email: "somiya.ambreen@mnsuam.edu.pk",
};

/**
 * The Student Council mailbox copied on every feedback message. Override with
 * STUDENT_COUNCIL_EMAIL if the mailbox ever changes. The Student Council *login*
 * is a separate account (role student_council) that sees all feedback.
 */
export function studentCouncilEmail(): string {
  return process.env.STUDENT_COUNCIL_EMAIL?.trim() || "student.council@mnsuam.edu.pk";
}
