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
 * Departments with no confirmed head (see data/directory.csv) stay placeholders:
 * faes-forestry, fssh-extension, fssh-islamic, fssh-english, fssh-cassp,
 * fabset-aiet, fabset-energy and admin-access
 * (falls back to the Registrar).
 */
export const CONTACT_UPDATES: ContactUpdate[] = [
  { kind: "dean", id: "faes", name: "Prof. Dr. Shafqat Saeed", email: "shafqat.saeed@mnsuam.edu.pk", source: "https://fis.mnsuam.edu.pk/api-cache/staff/43.json", replaces: ["dean.faes@mnsuam.edu.pk"] }, // high
  { kind: "dean", id: "ffhs", name: "Prof. Dr. Umar Farooq", email: "umar.farooq@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/images/2025/PostPros.pdf", replaces: ["dean.ffhs@mnsuam.edu.pk"] }, // medium
  { kind: "dean", id: "fssh", name: "Prof. Dr. Irfan Ahmad Baig", email: "irfan.baig@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/images/2025/PostPros.pdf", replaces: ["dean.fssh@mnsuam.edu.pk"] }, // owner confirmed still Dean FSS&H (28 Nov 2026); FIS experience record is out of date
  { kind: "dean", id: "fvas", name: "Prof. Dr. Muhammad Asif Raza", email: "asif.raza@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/images/2025/PostPros.pdf", replaces: ["dean.fvas@mnsuam.edu.pk"] }, // medium
  { kind: "dean", id: "foc", name: "Prof. Dr. Salman Qadri", email: "salman.qadri@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/academics/faculty-of-computing/", replaces: ["dean.foc@mnsuam.edu.pk"] }, // high (owner confirmed)
  { kind: "dean", id: "fabset", name: "Prof. Dr. Umar Farooq", email: "umar.farooq@mnsuam.edu.pk", source: "https://fis.mnsuam.edu.pk/api-cache/staff/26.json", replaces: ["dean.fabset@mnsuam.edu.pk", "hammad.nadeem@mnsuam.edu.pk", "alamgir.khan@mnsuam.edu.pk"] }, // owner confirmed Dean of both FF&HS and FABSET (28 Nov 2026)
  { kind: "chairperson", id: "faes-agronomy", name: "Prof. Dr. Abdul Ghaffar", email: "abdul.ghaffar@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/images/2025/UndergraduateProspectus2025_compressed.pdf" },  // medium confidence
  { kind: "chairperson", id: "faes-horticulture", name: "Dr. Kashif Razzaq", email: "kashif.razzaq@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/images/2025/UndergraduateProspectus2025_compressed.pdf" },  // medium confidence
  { kind: "chairperson", id: "faes-soil", name: "Prof. Dr. Tanveer Ul Haq", email: "tanveer.ulhaq@mnsuam.edu.pk", source: "https://fis.mnsuam.edu.pk/api-cache/staff/45.json" },  // high confidence
  { kind: "chairperson", id: "faes-ipbb", name: "Prof. Dr. Muhammad Hammad Nadeem Tahir", email: "hammad.nadeem@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/images/2025/UndergraduateProspectus2025_compressed.pdf" },  // medium confidence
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
  // University Administration offices (2025-26 Undergraduate Prospectus). admin-access has no
  // published head and stays a placeholder, so it falls back to the Registrar.
  { kind: "dean", id: "admin", name: "Registrar (University Administration)", email: "registrar@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/images/2025/UndergraduateProspectus2025_compressed.pdf" }, // fallback head for all offices; Registrar Office mailbox
  { kind: "chairperson", id: "admin-registrar", name: "Registrar", email: "registrar@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/images/2025/UndergraduateProspectus2025_compressed.pdf" }, // Registrar Office
  { kind: "chairperson", id: "admin-treasurer", name: "Treasurer (Mr. Muhammad Rafiq Farooqi)", email: "treasurer@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/images/2025/UndergraduateProspectus2025_compressed.pdf" }, // Office of the Treasurer
  { kind: "chairperson", id: "admin-exams", name: "Controller of Examinations (Mr. Zulfiqar Ali Tabassum)", email: "controller.exams@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/images/2025/UndergraduateProspectus2025_compressed.pdf" }, // Office of the Controller of Examinations
  { kind: "chairperson", id: "admin-admissions", name: "Registrar (no Admissions mailbox published)", email: "registrar@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/images/2025/UndergraduateProspectus2025_compressed.pdf" }, // FALLBACK: no admissions mailbox found
  { kind: "chairperson", id: "admin-dsa", name: "Director Students Affairs (Dr. M. Usman Jamshaid)", email: "dsa@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/images/2025/UndergraduateProspectus2025_compressed.pdf" }, // Directorate of Students Affairs
  { kind: "chairperson", id: "admin-hostel", name: "Hall Warden (Dr. Mirza Abdul Qayyum)", email: "hallwarden@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/images/2025/UndergraduateProspectus2025_compressed.pdf" }, // Office of the Hall Warden
  { kind: "chairperson", id: "admin-transport", name: "Transport Officer (Dr. Rana Binyamin)", email: "binyamin@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/images/2025/UndergraduateProspectus2025_compressed.pdf" }, // Transport Office (personal address, no office mailbox published)
  { kind: "chairperson", id: "admin-library", name: "Librarian (Dr. Ambreen Naz)", email: "chief.librarian@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/images/2025/UndergraduateProspectus2025_compressed.pdf" }, // Central Library
  { kind: "chairperson", id: "admin-its", name: "Incharge IT Services (Prof. Dr. Irfan Ahmad Baig)", email: "irfan.baig@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/images/2025/UndergraduateProspectus2025_compressed.pdf" }, // Directorate of IT (personal address, no office mailbox published)
  { kind: "chairperson", id: "admin-security", name: "Chief Security Officer (Maj. (Retd.) Shakil Ahmad)", email: "cso@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/images/2025/UndergraduateProspectus2025_compressed.pdf" }, // Directorate of Estate Management, security
  { kind: "chairperson", id: "admin-estate", name: "Directorate of Estate Management", email: "dem@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/images/2025/UndergraduateProspectus2025_compressed.pdf" }, // Directorate of Estate Management
  { kind: "chairperson", id: "admin-qec", name: "Director QEC", email: "qec@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/images/2025/UndergraduateProspectus2025_compressed.pdf" }, // Quality Enhancement Cell
  { kind: "chairperson", id: "admin-finaid", name: "Director Financial Assistance (Dr. Kashif Razzaq)", email: "kashif.razzaq@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/images/2025/UndergraduateProspectus2025_compressed.pdf" }, // Student Financial Aid Office (personal address)
  { kind: "chairperson", id: "admin-sports", name: "Director Sports (Mr. Muhammad Arqam Iqbal)", email: "sports@mnsuam.edu.pk", source: "https://mnsuam.edu.pk/images/2025/UndergraduateProspectus2025_compressed.pdf" }, // Directorate of Sports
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
